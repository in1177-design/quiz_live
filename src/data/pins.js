// Join codes. pins/{pin} is the public index guests read to find a game by its code; the game
// itself (games/{uid}/...) stays private. All code changes go through these helpers.
import { dbUpdate, dbSet, dbRemove, dbValue } from './core.js';
import { updateGame } from './gameWrite.js';
import { currentUid } from './owner.js';
import { gamePath, pinPath } from './paths.js';

// Gives a game its join code and registers the code.
export async function assignJoinCode(kind, gameId, code, title) {
  await updateGame(kind, gameId, { joinCode: code });
  await dbSet(pinPath(code), { ownerUid: currentUid(), kind, gameId, title: title || '' });
}

// Replaces a game's code: the new one is registered and the old one stops working.
export async function replaceJoinCode(kind, gameId, oldCode, newCode, title) {
  await assignJoinCode(kind, gameId, newCode, title);
  if (oldCode) await dbRemove(pinPath(oldCode));
}

// The join code saved on a game, or null.
export async function readJoinCode(kind, gameId) {
  return (await dbValue(`${await gamePath(kind, gameId)}/joinCode`)) || null;
}

// Keeps the name shown on the join screen in step with the game's title.
export async function syncPinTitle(kind, gameId, title) {
  const code = await readJoinCode(kind, gameId);
  if (code) await dbUpdate(pinPath(code), { title: title || '' });
}

// The title of the game behind a join code, or null.
export async function pinTitle(code) {
  return (await dbValue(`${pinPath(code)}/title`)) || null;
}
