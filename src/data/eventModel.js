// Pure rules of an event (no Firebase here, so they can be checked on their own and reused by
// screens): the status an event is really in right now, when its photos are deleted, and which
// changes are still allowed. Spec: hub tab "7א. אירועים: איפיון".

export const EVENT_SCHEMA_VERSION = 1;

// draft: missing a date or a game. scheduled: ready, code open for the lobby. live: first game was
// started. ended: the host ended it, or 24 hours passed since the first start. archived: hidden.
export const EVENT_STATUS = ['draft', 'scheduled', 'live', 'ended', 'archived'];

// A game inside an event: waiting -> active -> ended. Only one active at a time.
export const SLOT_STATUS = ['waiting', 'active', 'ended'];

export const AUTO_END_MS = 24 * 60 * 60 * 1000;   // decision 5: auto end 24h after the first start
export const RETENTION_DAYS = 30;                  // photos kept 30 days from the event date
export const EVENT_LANGUAGES = ['he', 'en', 'ru'];
export const EVENT_NAME_MAX = 80;

const DAY_MS = 24 * 60 * 60 * 1000;

// 'YYYY-MM-DD' (+ optional 'HH:MM') -> local time in ms, or null.
export function eventDateMs(date, time) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = /^\d{2}:\d{2}$/.test(time || '') ? time.split(':').map(Number) : [0, 0];
  return new Date(y, m - 1, d, hh, mm).getTime();
}

// When the event's photos are deleted: event date + 30 days. 'keep' (admin only) never deletes.
export function computeDeleteAt(date, retention = '30d') {
  if (retention === 'keep') return null;
  const ms = eventDateMs(date);
  return ms == null ? null : ms + RETENTION_DAYS * DAY_MS;
}

// Status before anything was started: draft until it has a date and at least one game.
export function readyStatus(event) {
  const hasGames = Object.keys(event?.games || {}).length > 0;
  return event?.date && hasGames ? 'scheduled' : 'draft';
}

// The status to show and to act on right now. A live event whose auto-end time has passed counts as
// ended even if nobody wrote that yet (so nothing stays "live" forever). Reopening clears autoEndAt.
export function effectiveStatus(event, now = Date.now()) {
  if (!event) return null;
  const s = event.status || 'draft';
  if (s === 'archived' || s === 'ended') return s;
  if (s === 'live') return event.autoEndAt && now >= event.autoEndAt ? 'ended' : 'live';
  return readyStatus(event);
}

export const isEventOpen = (event, now) => ['scheduled', 'live'].includes(effectiveStatus(event, now));
export const hasStarted = (event) => !!event?.firstStartedAt;

// Date can change until the event starts (spec section 3).
export const canEditDate = (event) => !hasStarted(event);

// Games list: add or reorder freely before start; once live only games that have not started.
export function canChangeSlot(event, slotStatus) {
  const s = effectiveStatus(event);
  if (s === 'ended' || s === 'archived') return false;
  return !slotStatus || slotStatus === 'waiting';
}

// Slots of an event as a sorted array: [{ slotId, order, gameId, kind, title, ... }].
export function sortedSlots(event) {
  return Object.entries(event?.games || {})
    .map(([slotId, g]) => ({ slotId, ...g }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

// "Today / upcoming / past" grouping for My events. Today = the event's date is today, or it is live.
export function eventBucket(event, now = Date.now()) {
  const s = effectiveStatus(event, now);
  if (s === 'archived') return 'archived';
  if (s === 'live') return 'today';
  if (s === 'ended') return 'past';
  const start = eventDateMs(event.date);
  if (start == null) return 'upcoming';                 // drafts with no date sit with upcoming
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const t0 = today.getTime();
  if (start >= t0 && start < t0 + DAY_MS) return 'today';
  return start >= t0 ? 'upcoming' : 'past';
}

// Cleans the optional/required fields a screen sends; unknown keys are dropped.
export function cleanEventFields(fields) {
  const out = {};
  if ('name' in fields) out.name = String(fields.name || '').trim().slice(0, EVENT_NAME_MAX);
  if ('date' in fields) out.date = fields.date || null;
  if ('time' in fields) out.time = fields.time || null;
  if ('language' in fields) out.language = fields.language || 'he';
  for (const k of ['location', 'description', 'coverImage']) if (k in fields) out[k] = fields[k] ? String(fields[k]) : null;
  return out;
}
