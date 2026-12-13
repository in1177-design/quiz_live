import { generateId } from './ids.js';
import { dbGet, dbSet, quizPath, questPath } from '../data/index.js';

// Copies a saved quiz (quizzes/{id}) or activity (quests/{id}) into a brand new record.
// Questions/tasks, settings and media are kept (media stays as references to the same files).
// Never copied: the join code (a fresh one is created later by the list card), the manual
// order (the copy lands at the top), and live data, which lives elsewhere (sessions/, questRuns/).
export async function duplicateItem(kind, id) {
  const path = kind === 'quest' ? questPath : quizPath;
  const snap = await dbGet(path(id));
  const src = snap.val();
  if (!src) throw new Error('item not found');
  const { joinCode, order, id: _id, ...rest } = src; // eslint-disable-line no-unused-vars
  const copy = { ...rest, title: `${(src.title || '').trim()} (עותק)`, createdAt: Date.now() };
  const newId = generateId();
  await dbSet(path(newId), copy);
  return newId;
}
