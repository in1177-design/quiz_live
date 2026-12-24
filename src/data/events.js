// Events: create, edit, start one game at a time, end. All event reads and writes go through here.
// Tree (spec tab 7א section 2):
//   events/{ownerUid}/{eventId}      private: name, date, status, language, joinCode, games/{slotId}, summary/{slotId}
//   play/{eventId}                   live: ownerUid, status, currentSlot, autoEndAt, participants/{uid}, slots/{slotId}
//   pins/{code}                      { kind: 'event', ownerUid, eventId, title }
//   gameUsage/{ownerUid}/{gameId}/{eventId}   { name, date, startedAt }
// Copy-on-start: a game is frozen into play/{eventId}/slots/{slotId}/snapshot when the host starts
// it, so later edits of the game never change a past event. games/{slotId}/custom (post-MVP) wins
// over the original game when present.
import { dbValue, dbExists, dbUpdate, dbWatch, dbTransaction } from './core.js';
import { currentUid, currentAnyUid } from './owner.js';
import { readGame } from './games.js';
import {
  eventsPath, eventPath, eventSlotPath, playPath, playSlotPath, participantPath,
  gameUsagePath, pinPath,
} from './paths.js';
import {
  EVENT_SCHEMA_VERSION, AUTO_END_MS, computeDeleteAt, readyStatus, effectiveStatus,
  canEditDate, canChangeSlot, cleanEventFields, sortedSlots,
} from './eventModel.js';

// Root-level multi-path write: every path lands together or none does.
const writeAll = (updates) => dbUpdate('/', updates);

const newId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
const sixDigits = () => String(Math.floor(100000 + Math.random() * 900000));

// A 6-digit code that no pin uses yet (old game codes included).
export async function generateEventCode() {
  for (let i = 0; i < 10; i++) {
    const code = sixDigits();
    if (!(await dbExists(pinPath(code)))) return code;
  }
  throw new Error('no free join code');
}

// ---- Create / read ----

// games: [{ gameId, kind: 'quiz'|'quest', title, pacing? }] in the order they will be played.
// Returns { eventId, joinCode }.
export async function createEvent({ games = [], retention = '30d', ...fields }) {
  const uid = currentUid();
  const eventId = newId();
  const joinCode = await generateEventCode();
  const clean = cleanEventFields({ language: 'he', ...fields });
  const slots = {};
  games.forEach((g, i) => { slots[newId()] = slotRecord(g, i); });
  const now = Date.now();
  const event = {
    ...clean,
    games: slots,
    joinCode,
    retention,
    deleteAt: computeDeleteAt(clean.date, retention),
    createdAt: now,
    updatedAt: now,
    schemaVersion: EVENT_SCHEMA_VERSION,
  };
  event.status = readyStatus(event);
  await writeAll({
    [eventPath(eventId, uid)]: event,
    [pinPath(joinCode)]: { kind: 'event', ownerUid: uid, eventId, title: clean.name || '' },
  });
  return { eventId, joinCode };
}

function slotRecord(g, order) {
  return { order, gameId: g.gameId, kind: g.kind, title: g.title || '', pacing: g.pacing || null };
}

export const readEvent = (eventId, uid) => dbValue(eventPath(eventId, uid));

// Live list of my events: callback gets [{ id, ...event }] newest date first.
export function watchMyEvents(cb, onError, uid) {
  return dbWatch(eventsPath(uid), (snap) => {
    const all = snap.val() || {};
    cb(Object.entries(all).map(([id, e]) => ({ id, ...e }))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.createdAt || 0) - (a.createdAt || 0)));
  }, onError);
}

export const watchEvent = (eventId, cb, onError, uid) => dbWatch(eventPath(eventId, uid), (snap) => cb(snap.val()), onError);
export const watchPlay = (eventId, cb, onError) => dbWatch(playPath(eventId), (snap) => cb(snap.val()), onError);

// ---- Edit ----

// Name, date, time, language and the optional fields. Date is locked once the event started.
export async function updateEvent(eventId, fields) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  if (!event) throw new Error('event not found');
  const clean = cleanEventFields(fields);
  if (('date' in clean || 'time' in clean) && !canEditDate(event)) throw new Error('date locked after start');
  const next = { ...event, ...clean };
  const updates = {};
  for (const [k, v] of Object.entries(clean)) updates[`${eventPath(eventId, uid)}/${k}`] = v;
  updates[`${eventPath(eventId, uid)}/updatedAt`] = Date.now();
  if ('date' in clean) updates[`${eventPath(eventId, uid)}/deleteAt`] = computeDeleteAt(next.date, event.retention);
  if (['draft', 'scheduled'].includes(event.status)) updates[`${eventPath(eventId, uid)}/status`] = readyStatus(next);
  if ('name' in clean && event.joinCode) updates[`${pinPath(event.joinCode)}/title`] = clean.name;
  await writeAll(updates);
}

// Admin only (rules enforce): keep photos forever, or back to 30 days.
export async function setRetention(eventId, retention, uid) {
  const event = await readEvent(eventId, uid);
  await dbUpdate(eventPath(eventId, uid), { retention, deleteAt: computeDeleteAt(event?.date, retention) });
}

// Adds a game at the end. The same game cannot appear twice in one event.
export async function addGameToEvent(eventId, game) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  if (!canChangeSlot(event)) throw new Error('event closed');
  const slots = sortedSlots(event);
  if (slots.some((s) => s.gameId === game.gameId)) throw new Error('game already in event');
  const slotId = newId();
  const next = { ...event, games: { ...event.games, [slotId]: {} } };
  const updates = {
    [eventSlotPath(eventId, slotId, uid)]: slotRecord(game, slots.length ? slots[slots.length - 1].order + 1 : 0),
    [`${eventPath(eventId, uid)}/updatedAt`]: Date.now(),
  };
  if (['draft', 'scheduled'].includes(event.status)) updates[`${eventPath(eventId, uid)}/status`] = readyStatus(next);
  await writeAll(updates);
  return slotId;
}

// Removes a game that has not started.
export async function removeGameFromEvent(eventId, slotId) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  const slotStatus = await dbValue(`${playSlotPath(eventId, slotId)}/status`);
  if (!canChangeSlot(event, slotStatus)) throw new Error('game already started');
  const games = { ...(event.games || {}) }; delete games[slotId];
  const updates = { [eventSlotPath(eventId, slotId, uid)]: null, [`${eventPath(eventId, uid)}/updatedAt`]: Date.now() };
  if (['draft', 'scheduled'].includes(event.status)) updates[`${eventPath(eventId, uid)}/status`] = readyStatus({ ...event, games });
  await writeAll(updates);
}

// New order for the games: slotIds in play order. Started games keep their place before the rest.
export async function reorderEventGames(eventId, slotIds) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  const play = (await dbValue(playPath(eventId))) || {};
  const started = sortedSlots(event).filter((s) => (play.slots?.[s.slotId]?.status || 'waiting') !== 'waiting').map((s) => s.slotId);
  const rest = slotIds.filter((id) => !started.includes(id) && event.games?.[id]);
  const updates = {};
  [...started, ...rest].forEach((id, i) => { updates[`${eventSlotPath(eventId, id, uid)}/order`] = i; });
  updates[`${eventPath(eventId, uid)}/updatedAt`] = Date.now();
  await writeAll(updates);
}

// ---- Run the event ----

// Starts one game of the event: freezes a copy of it, moves guests to it. Only one game is active
// at a time (decision 6). The first start makes the event live and sets the 24h auto end.
// makeRun(game) builds the live record the game screens run on (buildRun in utils/challenge.js);
// it lands at play/{eventId}/slots/{slotId}/run, addressed by eventRunRef(eventId, slotId).
export async function startEventGame(eventId, slotId, makeRun) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  if (!event) throw new Error('event not found');
  const status = effectiveStatus(event);
  if (status === 'ended' || status === 'archived') throw new Error('event ended');
  const slot = event.games?.[slotId];
  if (!slot) throw new Error('game not in event');
  const play = (await dbValue(playPath(eventId))) || null;
  if (play?.currentSlot && play.currentSlot !== slotId && play.slots?.[play.currentSlot]?.status === 'active') {
    throw new Error('another game is active');
  }
  if (play?.slots?.[slotId]?.status === 'ended') throw new Error('game already ended');
  const snapshot = slot.custom || (await readGame(slot.kind, slot.gameId, uid));
  if (!snapshot) throw new Error('game not found');

  const now = Date.now();
  const first = !event.firstStartedAt;
  const autoEndAt = first ? now + AUTO_END_MS : (event.autoEndAt ?? null);
  const updates = {
    [`${playPath(eventId)}/ownerUid`]: uid,
    [`${playPath(eventId)}/status`]: 'live',
    [`${playPath(eventId)}/currentSlot`]: slotId,
    [`${playPath(eventId)}/autoEndAt`]: autoEndAt,
    [`${playPath(eventId)}/name`]: event.name || '',
    [`${playPath(eventId)}/language`]: event.language || 'he',
    [playSlotPath(eventId, slotId)]: {
      status: 'active', kind: slot.kind, gameId: slot.gameId, title: slot.title || snapshot.title || '',
      snapshot, startedAt: now, run: makeRun ? { ...makeRun({ ...snapshot, id: slot.gameId }), eventCode: event.joinCode || null } : null,
    },
    [`${eventPath(eventId, uid)}/status`]: 'live',
    [`${eventPath(eventId, uid)}/updatedAt`]: now,
    [`${gameUsagePath(slot.gameId, uid)}/${eventId}`]: { name: event.name || '', date: event.date || null, startedAt: now },
  };
  if (first) {
    updates[`${eventPath(eventId, uid)}/firstStartedAt`] = now;
    updates[`${eventPath(eventId, uid)}/autoEndAt`] = autoEndAt;
    updates[`${playPath(eventId)}/firstStartedAt`] = now;
  }
  await writeAll(updates);
}

// Ends the active game and keeps its result in the event summary (winners and scores survive the
// 30-day photo cleanup). summary: { winners: [...], scores: {...}, ... } from the game engine.
export async function finishEventGame(eventId, slotId, summary = {}) {
  const uid = currentUid();
  const now = Date.now();
  const event = await readEvent(eventId, uid);
  const players = Object.keys((await dbValue(`${playSlotPath(eventId, slotId)}/run/players`)) || {}).length;
  await writeAll({
    [`${playSlotPath(eventId, slotId)}/status`]: 'ended',
    [`${playSlotPath(eventId, slotId)}/endedAt`]: now,
    [`${playPath(eventId)}/currentSlot`]: null,
    [`${eventPath(eventId, uid)}/summary/${slotId}`]: {
      players, ...summary, title: event?.games?.[slotId]?.title || '', kind: event?.games?.[slotId]?.kind || null, endedAt: now,
    },
    [`${eventPath(eventId, uid)}/updatedAt`]: now,
  });
}

// Host ends the whole event (decision 5: manual end, or auto 24h after the first start).
export async function endEvent(eventId) {
  const uid = currentUid();
  const now = Date.now();
  const play = await dbValue(playPath(eventId));
  const updates = {
    [`${eventPath(eventId, uid)}/status`]: 'ended',
    [`${eventPath(eventId, uid)}/endedAt`]: now,
    [`${eventPath(eventId, uid)}/updatedAt`]: now,
  };
  if (play) {
    updates[`${playPath(eventId)}/status`] = 'ended';
    updates[`${playPath(eventId)}/currentSlot`] = null;
    if (play.currentSlot && play.slots?.[play.currentSlot]?.status === 'active') {
      updates[`${playSlotPath(eventId, play.currentSlot)}/status`] = 'ended';
      updates[`${playSlotPath(eventId, play.currentSlot)}/endedAt`] = now;
    }
  }
  await writeAll(updates);
}

// The host reopens an ended event. The 24h auto end is turned off until she ends it again.
export async function reopenEvent(eventId) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  const status = event?.firstStartedAt ? 'live' : readyStatus(event);
  const updates = {
    [`${eventPath(eventId, uid)}/status`]: status,
    [`${eventPath(eventId, uid)}/autoEndAt`]: null,
    [`${eventPath(eventId, uid)}/endedAt`]: null,
    [`${eventPath(eventId, uid)}/updatedAt`]: Date.now(),
  };
  if (await dbExists(playPath(eventId))) {
    updates[`${playPath(eventId)}/status`] = status === 'live' ? 'live' : 'lobby';
    updates[`${playPath(eventId)}/autoEndAt`] = null;
  }
  await writeAll(updates);
}

// Archive hides an event from the main list; closed is never deleted.
export async function archiveEvent(eventId, archived = true) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  let back = readyStatus(event);
  if (event?.firstStartedAt) back = event.endedAt || effectiveStatus({ ...event, status: 'live' }) === 'ended' ? 'ended' : 'live';
  await dbUpdate(eventPath(eventId, uid), { status: archived ? 'archived' : back, updatedAt: Date.now() });
}

// Writes 'ended' for a live event whose 24h passed (the status is already treated as ended on read;
// this just makes the stored value match). Safe to call any time from the host screens.
export async function settleAutoEnd(eventId) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  if (event?.status === 'live' && effectiveStatus(event) === 'ended') await endEvent(eventId);
}

// ---- Runs from before events ----

// Where an old run of a game lives: questRuns/{code} for a journey, sessions/{code} for trivia.
const legacyRoot = (kind) => (kind === 'quest' ? 'questRuns' : 'sessions');

// The old run of a game by its join code, or null: { createdAt, status, players: n }.
export async function readLegacyRun(kind, pin) {
  if (!pin) return null;
  const run = await dbValue(`${legacyRoot(kind)}/${pin}`);
  if (!run?.createdAt) return null;
  return { createdAt: run.createdAt, status: run.status, players: Object.keys(run.players || {}).length };
}

// Attaches a game's old run (before events) to a game slot of this event: copies the whole run
// (players, groups, answers, votes, photo links) into play/{eventId}/slots/{slotId} as an ended
// game, keeps a link to the old code so the existing gallery and results screens still open it,
// and marks the event as run on that date. Copy only: the old run is left untouched.
export async function attachLegacyRun(eventId, slotId) {
  const uid = currentUid();
  const event = await readEvent(eventId, uid);
  const slot = event?.games?.[slotId];
  if (!slot) throw new Error('game not in event');
  const game = await readGame(slot.kind, slot.gameId, uid);
  const pin = game?.joinCode;
  const run = pin ? await dbValue(`${legacyRoot(slot.kind)}/${pin}`) : null;
  if (!run?.createdAt) throw new Error('no old run for this game');
  const { quest, quiz, ...rest } = run;
  const now = Date.now();
  const startedAt = run.createdAt;
  const players = Object.keys(run.players || {}).length;
  const updates = {
    [`${playPath(eventId)}/ownerUid`]: uid,
    [`${playPath(eventId)}/name`]: event.name || '',
    [`${playPath(eventId)}/language`]: event.language || 'he',
    [playSlotPath(eventId, slotId)]: {
      status: 'ended', kind: slot.kind, gameId: slot.gameId, title: slot.title || game.title || '',
      snapshot: quest || quiz || game, startedAt, endedAt: now,
      legacy: { root: legacyRoot(slot.kind), pin, copiedAt: now }, run: rest,
    },
    [`${eventPath(eventId, uid)}/summary/${slotId}`]: {
      title: slot.title || game.title || '', kind: slot.kind, players, legacyPin: pin, endedAt: now,
    },
    [`${gameUsagePath(slot.gameId, uid)}/${eventId}`]: { name: event.name || '', date: event.date || null, startedAt },
    [`${eventPath(eventId, uid)}/updatedAt`]: now,
  };
  if (!event.firstStartedAt || startedAt < event.firstStartedAt) {
    updates[`${eventPath(eventId, uid)}/firstStartedAt`] = startedAt;
    updates[`${playPath(eventId)}/firstStartedAt`] = startedAt;
  }
  // An old run is over: the event counts as ended unless a game of it is running right now.
  const play = await dbValue(playPath(eventId));
  const active = play?.currentSlot && play.slots?.[play.currentSlot]?.status === 'active';
  if (!active && event.status !== 'archived') {
    updates[`${eventPath(eventId, uid)}/status`] = 'ended';
    updates[`${eventPath(eventId, uid)}/endedAt`] = now;
    updates[`${playPath(eventId)}/status`] = 'ended';
  }
  await writeAll(updates);
}

// ---- Guests ----

// What a join code leads to: { kind: 'event', eventId, ownerUid, title } or an old game pin, or null.
export const resolveJoinCode = (code) => dbValue(pinPath(code));

// Name and avatar, once per event (decision 2). Returns the stored record; a second call keeps the
// first name and avatar (locked across games; only the host can fix them with setParticipant).
export async function joinEvent(eventId, { name, avatar = null }) {
  const uid = currentAnyUid();
  const res = await dbTransaction(participantPath(eventId, uid), (cur) => {
    if (cur) return undefined;   // already joined: keep it
    return { name: String(name || '').trim().slice(0, 40), avatar, joinedAt: Date.now() };
  });
  return res.snapshot.val();
}

export const myParticipant = (eventId) => dbValue(participantPath(eventId, currentAnyUid()));

// Host fixes a guest's name or avatar.
export async function setParticipant(eventId, guestUid, fields) {
  const out = {};
  if ('name' in fields) out.name = String(fields.name || '').trim().slice(0, 40);
  if ('avatar' in fields) out.avatar = fields.avatar || null;
  await dbUpdate(participantPath(eventId, guestUid), out);
}

// ---- Games ----

// Events a game ran in: [{ eventId, name, date, startedAt }], newest first.
export async function readGameUsage(gameId, uid) {
  const all = (await dbValue(gameUsagePath(gameId, uid))) || {};
  return Object.entries(all).map(([eventId, u]) => ({ eventId, ...u })).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
}

// ---- Moving runs from before events into events (spec section 10, phase 5) ----

const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Dry run: which old runs of these games (from useMyGames: { kind, id, joinCode, title }) would
// become an event, and which are skipped. Nothing is written.
// -> [{ kind, gameId, title, pin, createdAt, players, skip: null | 'attached' | 'live' }]
export async function planLegacyMigration(games, now = Date.now()) {
  const uid = currentUid();
  const events = (await dbValue(eventsPath(uid))) || {};
  const attached = new Set();
  Object.values(events).forEach((e) => Object.values(e.summary || {}).forEach((s) => { if (s?.legacyPin) attached.add(`${s.kind}:${s.legacyPin}`); }));
  const out = [];
  for (const g of games) {
    if (!g.joinCode) continue;
    const run = await readLegacyRun(g.kind, g.joinCode).catch(() => null);
    if (!run) continue;
    let skip = null;
    if (attached.has(`${g.kind}:${g.joinCode}`)) skip = 'attached';
    else if (now - run.createdAt < AUTO_END_MS) skip = 'live';
    out.push({ kind: g.kind, gameId: g.id, title: g.title || '', pin: g.joinCode, createdAt: run.createdAt, players: run.players, skip });
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

// Copies one old run into a new ended event of one game: named after the game, dated the day it
// ran. The old run stays as it is. Its photos stay in their old folder, so the event gets no
// delete date (deleteAt: null) and the 30-day cleanup never touches them.
export async function migrateLegacyRun(item) {
  const uid = currentUid();
  const { eventId } = await createEvent({
    name: item.title || 'הפעלה', date: dayOf(item.createdAt),
    games: [{ gameId: item.gameId, kind: item.kind, title: item.title }],
  });
  const event = await readEvent(eventId, uid);
  const slotId = Object.keys(event?.games || {})[0];
  await attachLegacyRun(eventId, slotId);
  await dbUpdate(eventPath(eventId, uid), { deleteAt: null, migratedFrom: { kind: item.kind, pin: item.pin, at: Date.now() } });
  return eventId;
}
