// Admin role. A user is an admin when admins/{uid} is true in the database (set by hand in the
// Firebase console; no server code needed). Admins can READ other users' games and profiles, never
// write them (the rules enforce this too). Profiles: users/{uid} = { name, email, ...profile fields }. Name and
// email are written by the user at sign-in so the admin list can show who is who; the profile fields are
// saved from the account page (profile.js).
import { dbValue, dbUpdate } from './core.js';
import { normalizeProfile, profileLabel, PROFILE_ROLES, PROFILE_BUILDS, PROFILE_HEARD } from './profile.js';
import { currentUid } from './owner.js';
import { quizzesPath, questsPath } from './paths.js';

export async function isAdmin() {
  try { return (await dbValue(`admins/${currentUid()}`)) === true; } catch { return false; }
}

export async function saveMyProfile(user) {
  if (!user || user.anonymous) return;
  // update, not set: a set would erase the profile fields saved from the account page
  try { await dbUpdate(`users/${user.uid}`, { name: user.name || '', email: user.email || '' }); } catch (e) { console.warn('profile not saved', e); }
}

// Every account that owns games or has a profile. Phone is included only when the user consented to be called.
export async function listUsers() {
  const games = (await dbValue('games')) || {};
  const profiles = (await dbValue('users')) || {};
  const uids = [...new Set([...Object.keys(games), ...Object.keys(profiles)])];
  return uids.map((uid) => {
    const g = games[uid] || {};
    const raw = profiles[uid] || {};
    const p = normalizeProfile(raw);
    return {
      uid, name: raw.name || '', email: raw.email || '',
      quizzes: Object.keys(g.quizzes || {}).length, quests: Object.keys(g.quests || {}).length,
      role: profileLabel(PROFILE_ROLES, p.role),
      wantsToBuild: p.wantsToBuild.map((k) => profileLabel(PROFILE_BUILDS, k)).filter(Boolean),
      note: p.note,
      heardFrom: profileLabel(PROFILE_HEARD, p.heardFrom),
      phone: p.phoneConsent ? p.phone : '',
      marketing: p.marketingConsent,
    };
  });
}

// One user's games, read-only: { quizzes: [{id,title,...}], quests: [...] }
export async function readUserGames(uid) {
  const [q, a] = await Promise.all([dbValue(quizzesPath(uid)), dbValue(questsPath(uid))]);
  const list = (o) => Object.entries(o || {}).map(([id, v]) => ({ id, ...v }));
  return { quizzes: list(q), quests: list(a) };
}
