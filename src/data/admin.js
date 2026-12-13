// Admin role. A user is an admin when admins/{uid} is true in the database (set by hand in the
// Firebase console; no server code needed). Admins can READ other users' games and profiles, never
// write them (the rules enforce this too). Profiles: users/{uid} = { name, email } written by the
// user at sign-in so the admin list can show who is who.
import { dbValue, dbSet } from './core.js';
import { currentUid } from './owner.js';
import { quizzesPath, questsPath } from './paths.js';

export async function isAdmin() {
  try { return (await dbValue(`admins/${currentUid()}`)) === true; } catch { return false; }
}

export async function saveMyProfile(user) {
  if (!user || user.anonymous) return;
  try { await dbSet(`users/${user.uid}`, { name: user.name || '', email: user.email || '' }); } catch (e) { console.warn('profile not saved', e); }
}

// Every account that owns games: [{ uid, name, email, quizzes, quests }]
export async function listUsers() {
  const games = (await dbValue('games')) || {};
  const profiles = (await dbValue('users')) || {};
  return Object.entries(games).map(([uid, g]) => ({
    uid, name: profiles[uid]?.name || '', email: profiles[uid]?.email || '',
    quizzes: Object.keys(g.quizzes || {}).length, quests: Object.keys(g.quests || {}).length,
  }));
}

// One user's games, read-only: { quizzes: [{id,title,...}], quests: [...] }
export async function readUserGames(uid) {
  const [q, a] = await Promise.all([dbValue(quizzesPath(uid)), dbValue(questsPath(uid))]);
  const list = (o) => Object.entries(o || {}).map(([id, v]) => ({ id, ...v }));
  return { quizzes: list(q), quests: list(a) };
}
