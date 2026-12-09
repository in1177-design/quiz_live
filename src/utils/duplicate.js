import { ref, get, set } from 'firebase/database';
import { db } from '../firebase.js';
import { generateId } from './ids.js';

// Copies a saved quiz (quizzes/{id}) or activity (quests/{id}) into a brand new record.
// Questions/tasks, settings and media are kept (media stays as references to the same files).
// Never copied: the join code (a fresh one is created later by the list card), the manual
// order (the copy lands at the top), and live data, which lives elsewhere (sessions/, questRuns/).
export async function duplicateItem(kind, id) {
  const base = kind === 'quest' ? 'quests' : 'quizzes';
  const snap = await get(ref(db, `${base}/${id}`));
  const src = snap.val();
  if (!src) throw new Error('item not found');
  const { joinCode, order, id: _id, ...rest } = src; // eslint-disable-line no-unused-vars
  const copy = { ...rest, title: `${(src.title || '').trim()} (עותק)`, createdAt: Date.now() };
  const newId = generateId();
  await set(ref(db, `${base}/${newId}`), copy);
  return newId;
}
