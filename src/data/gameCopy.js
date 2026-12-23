// The one-time copy of a user's saved games into the unified shape and place (step 5 of
// docs/architecture/unified-data-plan.md, section 8), and the copy back (section 9).
//
// copyGamesToNewPlace: every game in games/{uid}/quizzes and games/{uid}/quests is converted and
//   written to games/{uid}/{id}. The old game is NOT changed. A game that is already in the new place
//   is skipped, so a second run changes nothing. A game that fails a check is not copied and is
//   listed in the report (the others still are). dryRun = only the report, nothing is written.
// copyGamesBack: the way back. A game in the new place that was edited after the copy (or created
//   there) is written back to the old folder in the old shape, then the new copy is removed. A game
//   that was not edited just has its new copy removed (the old one is still the same). If the old
//   game itself was changed after the copy as well, the game is left alone and reported.
//   A game with a "deleted" marker (games/{uid}/deletedGames/{id}) is never copied again, never brought
//   back, and its marker is never removed: it is listed as 'deleted'.
// pins/ and every joinCode are never touched.
import { dbValue, dbSet, dbRemove, dbTransaction } from './core.js';
import { gamesPath, gameNewPath, quizPath, questPath, OLD_GAME_FOLDERS, DELETED_GAMES } from './paths.js';
import { GAME_SCHEMA, roundTrip, toLegacyGame, dbClean, compareGames } from '../utils/challenge.js';
import { generateId } from '../utils/ids.js';

// Kill switch: false hides the buttons and makes both functions refuse to run.
export const GAME_COPY_ENABLED = true;

const KINDS = ['quiz', 'quest'];
const oldPath = (kind, id, uid) => (kind === 'quest' ? questPath : quizPath)(id, uid);
const isUnifiedNode = (v) => v?.schema === GAME_SCHEMA && KINDS.includes(v.kind);

// ---- Fingerprint: a short number computed from a game's content (key order does not matter).
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
export function fingerprint(game) {
  const s = stable(dbClean(game) ?? {});
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

// ---- Checks (plan section 8, item 7)
const urls = (v, out = []) => {
  if (typeof v === 'string') { if (/^https?:\/\//.test(v)) out.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach((x) => urls(x, out));
  return out.sort();
};
const idsOf = (list) => (list || []).map((x) => x?.id);

// Problems found when comparing a source game with its unified copy; [] = nothing lost.
function checkCopy(kind, source, unified, lost) {
  const problems = lost.map((p) => `ערך אבד: ${p}`);
  if (kind === 'quiz') {
    if (unified.tasks.length !== (source.questions || []).length) problems.push('מספר המשימות שונה ממספר השאלות');
    if (unified.tasks.some((t) => t.challenges.length !== 1)) problems.push('משימה בחידון בלי אתגר אחד בדיוק');
  } else {
    if (unified.tasks.length !== (source.tasks || []).length) problems.push('מספר המשימות שונה');
    (source.tasks || []).forEach((t, i) => {
      if (Array.isArray(t.stages) && t.stages.length) {
        if (t.id !== unified.tasks[i]?.id) problems.push(`מזהה משימה ${i + 1} שונה`);
        if (stable(idsOf(t.stages)) !== stable(idsOf(unified.tasks[i]?.challenges))) problems.push(`מזהי השלבים במשימה ${i + 1} שונים`);
      }
    });
  }
  if (stable(urls(source)) !== stable(urls(toLegacyGame(unified)))) problems.push('רשימת כתובות התמונות שונה');
  return problems;
}

// The old games of one user as [{ kind, id, game }], and the ids already in the new place.
function oldGames(node) {
  const out = [];
  KINDS.forEach((kind) => Object.entries(node?.[OLD_GAME_FOLDERS[kind]] || {}).forEach(([id, game]) => out.push({ kind, id, game })));
  return out;
}

const emptyReport = (dryRun) => ({ dryRun, rows: [], counts: {} });
function finish(report) {
  report.rows.forEach((r) => { report.counts[r.status] = (report.counts[r.status] || 0) + 1; });
  return report;
}

// ---- Copy to the new place
export async function copyGamesToNewPlace({ dryRun = true, uid, now = Date.now(), newId = generateId } = {}) {
  if (!GAME_COPY_ENABLED) throw new Error('game copy is switched off');
  const node = (await dbValue(gamesPath(uid))) || {};
  const list = oldGames(node);
  const report = emptyReport(dryRun);
  for (const { kind, id, game } of list) {
    const row = { kind, id, title: game?.title || '', status: 'copy', problems: [], added: [] };
    report.rows.push(row);
    if (node[DELETED_GAMES]?.[id]) { row.status = 'deleted'; row.problems.push('המשחק נמחק אחרי ההעתקה, לא מועתק שוב'); continue; }
    if (node[id] !== undefined) {
      if (isUnifiedNode(node[id])) { row.status = 'exists'; continue; }
      row.status = 'stopped'; row.problems.push('המקום החדש תפוס במשהו שאינו משחק'); continue;
    }
    if (list.some((o) => o.id === id && o.kind !== kind)) { row.status = 'stopped'; row.problems.push('אותו מזהה בחידונים ובפעילויות'); continue; }
    const r = roundTrip(kind, game, { newId });
    if (r.error) { row.status = 'stopped'; row.problems.push(r.error); continue; }
    row.added = compareGames(game, toLegacyGame(r.unified)).added; // defaults the copy filled in (an old task read into stages...)
    row.problems = checkCopy(kind, game, r.unified, r.lost);
    if (row.problems.length) { row.status = 'stopped'; continue; }
    if (dryRun) continue;
    const value = dbClean({ ...r.unified, updatedAt: now, migratedFrom: { folder: OLD_GAME_FOLDERS[kind], at: now, hash: fingerprint(game) } });
    // Created only if nothing is there yet, so a game edited in the new place is never overwritten.
    const res = await dbTransaction(gameNewPath(id, uid), (cur) => (cur ? undefined : value));
    if (!res.committed) row.status = 'exists';
  }
  return finish(report);
}

// ---- Copy back to the old place
export async function copyGamesBack({ dryRun = true, uid } = {}) {
  if (!GAME_COPY_ENABLED) throw new Error('game copy is switched off');
  const node = (await dbValue(gamesPath(uid))) || {};
  const report = emptyReport(dryRun);
  const reserved = Object.values(OLD_GAME_FOLDERS);
  for (const [id, v] of Object.entries(node[DELETED_GAMES] || {})) {
    const kind = v?.kind;
    const old = KINDS.includes(kind) ? node[OLD_GAME_FOLDERS[kind]]?.[id] : null;
    if (old) report.rows.push({ kind, id, title: old.title || '', status: 'deleted', problems: ['המשחק נמחק אחרי ההעתקה: לא מוחזר, הסמן והמשחק הישן נשארים'], added: [] });
  }
  for (const [id, v] of Object.entries(node)) {
    if (reserved.includes(id) || id === DELETED_GAMES || !isUnifiedNode(v)) continue;
    const kind = v.kind;
    const row = { kind, id, title: v.title || '', status: 'remove', problems: [], added: [] };
    report.rows.push(row);
    const oldGame = node[OLD_GAME_FOLDERS[kind]]?.[id];
    const from = v.migratedFrom;
    const edited = !from || (v.updatedAt || 0) > from.at;
    if (!from && oldGame) { row.status = 'conflict'; row.problems.push('המשחק נוצר במבנה החדש, ובישן יש משחק עם אותו מזהה'); continue; }
    if (edited && from && fingerprint(oldGame) !== from.hash) { row.status = 'conflict'; row.problems.push('המשחק נערך גם בישן וגם בחדש אחרי ההעתקה'); continue; }
    if (edited) row.status = 'back';
    if (dryRun) continue;
    if (edited) {
      const legacy = dbClean(toLegacyGame(v)) || {};
      await dbSet(oldPath(kind, id, uid), legacy);
      const back = await dbValue(oldPath(kind, id, uid));
      const diff = compareGames(legacy, back);
      if (diff.lost.length || diff.added.length) { row.status = 'conflict'; row.problems.push('הבדיקה אחרי הכתיבה לישן נכשלה, המשחק החדש נשאר'); continue; }
    }
    await dbRemove(gameNewPath(id, uid));
  }
  return finish(report);
}
