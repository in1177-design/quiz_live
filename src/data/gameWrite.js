// The one place that writes saved games (step 4 of docs/architecture/unified-data-plan.md).
// The editors still work with the OLD shape of a game (a quiz has `questions`, a quest has `tasks`
// with `stages`); this file decides where the write goes:
//   - a game already in the new place (games/{uid}/{id}, schema 2): the change is applied to it and
//     saved in the new shape, in one atomic step (a transaction);
//   - a game that is still in the old folder: written there exactly as before (old stays old);
//   - a game that does not exist yet: created in the new place. If its fields do not fit the new
//     shape (an unknown field), it is saved in the old folder as before, and the problem is logged.
// Nothing here touches pins/ except to delete a game's codes.
import { dbValue, dbUpdate, dbRemove, dbSet, dbExists, dbTransaction } from './core.js';
import { gameNewPath, quizPath, questPath, pinPath, tombstonePath } from './paths.js';
import { GAME_SCHEMA, toUnifiedGame, toLegacyGame, dbClean } from '../utils/challenge.js';

const oldPath = (kind, id, uid) => (kind === 'quest' ? questPath : quizPath)(id, uid);
const isUnified = (v, kind) => v?.schema === GAME_SCHEMA && v.kind === kind;

// 'new' | 'old' | null (the game does not exist).
export async function whereIsGame(kind, id, uid) {
  if (await dbExists(`${gameNewPath(id, uid)}/schema`)) return 'new';
  if (await dbExists(oldPath(kind, id, uid))) return 'old';
  return null;
}

// Applies a change (old shape, same meaning as a database update: null removes a field) to a
// game in the new shape and returns the new shape. Quiz questions keep their ids by position.
function applyPatch(kind, cur, patch) {
  const merged = dbClean({ ...toLegacyGame(cur), ...patch }) || {};
  const next = toUnifiedGame(kind, merged);
  if (kind === 'quiz') {
    next.tasks = (next.tasks || []).map((t, i) => {
      const was = cur.tasks?.[i];
      return was ? { ...t, id: was.id, challenges: t.challenges.map((c, j) => ({ ...c, id: was.challenges?.[j]?.id ?? c.id })) } : t;
    });
  }
  if (cur.migratedFrom) next.migratedFrom = cur.migratedFrom;
  next.updatedAt = Math.max(Date.now(), (cur.updatedAt || 0) + 1);
  return dbClean(next);
}

function createUnified(kind, fields) {
  return dbClean({ ...toUnifiedGame(kind, dbClean(fields) || {}), updatedAt: Date.now() });
}

// Saves a change to a game. `patch` is an object of fields in the old shape (what the editors have
// always passed to a database update), or a function of the game in the old shape ({} when it does not exist yet) that returns one.
export async function updateGame(kind, id, patch, uid) {
  const makePatch = typeof patch === 'function' ? patch : () => patch;
  const where = await whereIsGame(kind, id, uid);
  if (where === 'old') return dbUpdate(oldPath(kind, id, uid), makePatch((await dbValue(oldPath(kind, id, uid))) || {}));
  let failure = null;
  let fallbackToOld = false;
  const res = await dbTransaction(gameNewPath(id, uid), (cur) => {
    try {
      if (isUnified(cur, kind)) return applyPatch(kind, cur, makePatch(toLegacyGame(cur)));
      if (!cur) {
        try { return createUnified(kind, makePatch({})); } catch (err) { console.error('saving in the old place, the game does not fit the new shape:', err); fallbackToOld = true; return undefined; }
      }
      failure = new Error(`games/${id} exists and is not a ${kind}`);
    } catch (err) {
      failure = err;
    }
    return undefined;
  });
  if (fallbackToOld) return dbUpdate(oldPath(kind, id, uid), makePatch({}));
  if (failure) throw failure;
  if (!res.committed) throw new Error('the game could not be saved');
  return undefined;
}

// Changes one quiz question (fields in the old shape, null removes a field).
export async function updateQuizQuestion(id, index, fields, uid) {
  if ((await whereIsGame('quiz', id, uid)) === 'old') return dbUpdate(`${oldPath('quiz', id, uid)}/questions/${index}`, fields);
  return updateGame('quiz', id, (game) => ({ questions: (game.questions || []).map((q, i) => (i === index ? { ...q, ...fields } : q)) }), uid);
}

// Deletes a game and its join codes. The old folder is never changed for a game that was copied to
// the new place (kept for the two-week review, step 7): the new game is removed and a small "deleted"
// marker is written first, so the readers do not fall back to the old copy. A game that is only in the
// old folder, or only in the new place, is deleted as before.
export async function deleteGame(kind, id, uid) {
  const places = [gameNewPath(id, uid), oldPath(kind, id, uid)];
  const copied = (await dbExists(`${places[0]}/schema`)) && (await dbExists(places[1]));
  for (const place of places) {
    try {
      const code = await dbValue(`${place}/joinCode`);
      if (code) await dbRemove(pinPath(code));
    } catch (err) { console.error(err); }
  }
  if (copied) {
    await dbSet(tombstonePath(id, uid), { kind, at: Date.now() });
    await dbRemove(places[0]);
    return;
  }
  for (const place of places) await dbRemove(place);
}
