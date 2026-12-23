// One-time copy of the old flat data (quizzes/{id}, quests/{id}) into the signed-in user's own
// folder (games/{uid}/...) and registration of their join codes in pins/. Copy only: the old data
// is left untouched, and a game that already exists at the destination is skipped, so it is safe
// to press twice. Returns { quizzes, quests, skipped }.
import { dbSet, dbValue } from './core.js';
import { readGame } from './games.js';
import { currentUid } from './owner.js';
import { quizPath, questPath, pinPath } from './paths.js';

export async function copyLegacyGamesToMe() {
  const uid = currentUid();
  const result = { quizzes: 0, quests: 0, skipped: 0 };
  for (const [kind, root, toPath, key] of [['quiz', 'quizzes', quizPath, 'quizzes'], ['quest', 'quests', questPath, 'quests']]) {
    const all = (await dbValue(root)) || {};
    for (const [id, game] of Object.entries(all)) {
      if (await readGame(kind, id, uid)) { result.skipped += 1; continue; }
      await dbSet(toPath(id, uid), game);
      if (game.joinCode) await dbSet(pinPath(game.joinCode), { ownerUid: uid, kind, gameId: id, title: game.title || '' });
      result[key] += 1;
    }
  }
  return result;
}
