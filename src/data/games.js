// The one place that reads saved games. A game lives in games/{ownerUid}/{id} (the unified shape,
// utils/challenge.js) or, until it is copied there, in the old folders games/{ownerUid}/quizzes/{id}
// and games/{ownerUid}/quests/{id}. Readers here return every game in the OLD shape, which is what
// the screens read today; a game found in the new place is translated down. The new place wins
// when a game is in both. Nothing here writes.
import { dbValue, dbWatch } from './core.js';
import { gamesPath, gameNewPath, quizPath, questPath, OLD_GAME_FOLDERS } from './paths.js';
import { GAME_SCHEMA, toLegacyGame } from '../utils/challenge.js';

const isUnified = (v, kind) => v?.schema === GAME_SCHEMA && v.kind === kind;

// The games of one kind inside a games/{uid} node, as { id: game } in the old shape.
export function gamesOfKind(node, kind) {
  const out = { ...(node?.[OLD_GAME_FOLDERS[kind]] || {}) };
  Object.entries(node || {}).forEach(([id, v]) => {
    if (!Object.values(OLD_GAME_FOLDERS).includes(id) && isUnified(v, kind)) out[id] = toLegacyGame(v);
  });
  return out;
}

// Live list of one user's games of one kind: onGames({ id: game }). Returns the unsubscribe function.
export const watchGames = (kind, onGames, onError, uid) => dbWatch(gamesPath(uid), (snap) => onGames(gamesOfKind(snap.val(), kind)), onError);

// One game (old shape), or null.
export async function readGame(kind, id, uid) {
  const unified = await dbValue(gameNewPath(id, uid));
  if (isUnified(unified, kind)) return toLegacyGame(unified);
  return dbValue((kind === 'quest' ? questPath : quizPath)(id, uid));
}

// One user's games, once: { quizzes: [{ id, ... }], quests: [...] }.
export async function readUserGames(uid) {
  const node = await dbValue(gamesPath(uid));
  const list = (kind) => Object.entries(gamesOfKind(node, kind)).map(([id, v]) => ({ id, ...v }));
  return { quizzes: list('quiz'), quests: list('quest') };
}
