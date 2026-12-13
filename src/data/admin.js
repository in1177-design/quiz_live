// Admin role. A user is an admin when admins/{uid} is true in the database (set by hand in the
// Firebase console; no server code needed). Admins can READ other users' games and profiles, never
// write them (the rules enforce this too). Profiles: users/{uid} = { name, email, ...profile fields }. Name and
// email are written by the user at sign-in so the admin list can show who is who; the profile fields are
// saved from the account page (profile.js).
import { dbValue, dbUpdate, dbWatch } from './core.js';
import { effectiveStatus } from './eventModel.js';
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

// Live, read-only view of everything for the admin "Data" screen. Watches users/, games/ and events/
// (the rules let an admin read all three) and calls onData({ users, games, events }) with flat rows on
// every change. Returns the unsubscribe function. Nothing here ever writes.
export function watchAdminData(onData, onError) {
  const raw = { users: undefined, games: undefined, events: undefined };
  const emit = () => {
    if (Object.values(raw).some((v) => v === undefined)) return;
    const profiles = raw.users || {};
    const owners = {};
    Object.entries(profiles).forEach(([uid, p]) => { owners[uid] = p?.name || p?.email || uid; });
    const ownerName = (uid) => owners[uid] || uid;
    const games = [];
    const counts = {};
    Object.entries(raw.games || {}).forEach(([uid, g]) => {
      [['quizzes', 'quiz'], ['quests', 'quest']].forEach(([key, kind]) => {
        Object.entries(g?.[key] || {}).forEach(([id, v]) => {
          counts[uid] = counts[uid] || { quiz: 0, quest: 0 };
          counts[uid][kind] += 1;
          games.push({ id, kind, uid, owner: ownerName(uid), title: v?.title || v?.name || '', joinCode: v?.joinCode || '', updatedAt: v?.updatedAt || v?.createdAt || 0 });
        });
      });
    });
    const events = [];
    Object.entries(raw.events || {}).forEach(([uid, list]) => {
      Object.entries(list || {}).forEach(([id, e]) => {
        events.push({ id, uid, owner: ownerName(uid), name: e?.name || '', date: e?.date || '', status: effectiveStatus(e) || 'draft', games: Object.keys(e?.games || {}).length, joinCode: e?.joinCode || '', createdAt: e?.createdAt || 0 });
      });
    });
    const uids = [...new Set([...Object.keys(profiles), ...Object.keys(counts)])];
    const users = uids.map((uid) => {
      const u = profiles[uid] || {};
      const p = normalizeProfile(u);
      const c = counts[uid] || { quiz: 0, quest: 0 };
      return {
        uid, name: u.name || '', email: u.email || '', quizzes: c.quiz, quests: c.quest,
        events: events.filter((e) => e.uid === uid).length,
        role: profileLabel(PROFILE_ROLES, p.role),
        wantsToBuild: p.wantsToBuild.map((k) => profileLabel(PROFILE_BUILDS, k)).filter(Boolean),
        note: p.note, heardFrom: profileLabel(PROFILE_HEARD, p.heardFrom),
        phone: p.phoneConsent ? p.phone : '', marketing: p.marketingConsent,
      };
    });
    onData({ users, games, events });
  };
  const offs = Object.keys(raw).map((k) => dbWatch(k, (snap) => { raw[k] = snap.val() || {}; emit(); }, onError));
  return () => offs.forEach((off) => off());
}
