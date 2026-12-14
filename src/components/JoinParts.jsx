import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dbGet, dbWatch, pinTitle, parseRunRef } from '../data/index.js';

// Shared pieces of the join screens (quiz and activity), so both look the same and a design
// change here shows up everywhere: the quiz/activity name up top, the join code small at the bottom.

// The title of the saved quiz/activity (quizzes / quests) whose permanent join code is `code`, or
// null. The invite link exists before the host presses "הפעל", so this is how the join screen knows
// the name before there is a live run. Uses the joinCode index when the deployed rules have it,
// else reads the list and filters here.
export async function findTitleByJoinCode(code) {
  if (!code) return null;
  return pinTitle(code);
}

// The title stored at `${root}/${pin}/${titlePath}` (e.g. sessions/1234/quiz/title; root may be a
// path function such as sessionPath, so a game inside an event is found too); when there is
// no live run yet, the title of the saved quiz/activity with that join code (sourceRoot).
// undefined = not loaded yet / no code, null = no such code, string = the title.
export function useJoinTitle(root, titlePath, pin, sourceRoot) {
  const [title, setTitle] = useState(undefined);
  useEffect(() => {
    const code = (pin || '').trim();
    if (!code) { setTitle(undefined); return undefined; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const snap = await dbGet(`${typeof root === 'function' ? root(code) : `${root}/${code}`}/${titlePath}`);
        const live = snap.exists() ? snap.val() : null;
        const result = live || await findTitleByJoinCode(code);
        if (!cancelled) setTitle(result || null);
      } catch {
        if (!cancelled) setTitle(undefined);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [root, titlePath, pin, sourceRoot]);
  return title;
}

// Small label ("הצטרפות לחידון") above the big name of the quiz/activity; just the label until
// the name is known.
export function JoinHeading({ label, title }) {
  return (
    <div style={{ textAlign: 'center' }}>
      {title && <div className="dim" style={{ fontSize: 15, marginBottom: 4 }}>{label}</div>}
      <div className="title" style={{ fontSize: 26, lineHeight: 1.25 }}>{title || label}</div>
    </div>
  );
}

// The join code, kept small at the bottom. When it came in the invite link and it is valid it is
// just shown as text; otherwise it is a small field to type it in.
export function JoinPinField({ pin, setPin, fromLink, title }) {
  if (fromLink && title) {
    return <div className="dim" style={{ fontSize: 13, textAlign: 'center' }}>קוד הצטרפות: {pin}</div>;
  }
  return (
    <input
      className="input"
      placeholder="קוד הצטרפות"
      value={pin}
      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
      inputMode="numeric"
      maxLength={6}
      style={{ textAlign: 'center', fontSize: 15, padding: '8px 12px', letterSpacing: 2 }}
    />
  );
}

// ---- Joining through an event ----
// A guest joins an event once (name + avatar, kept in play/{eventId}/participants and here), then
// each game of the event opens on its run ref ("{eventId}~{slotId}"). The game's own join screen
// uses this to skip asking again, and every game screen follows the event to its next game.
const EVENT_GUEST_KEY = 'event_guest';

export function saveEventGuest(guest) {
  localStorage.setItem(EVENT_GUEST_KEY, JSON.stringify(guest));
}

// { eventId, code, name, avatar } when pin is a game of the event this device joined, else null.
export function eventGuestFor(pin) {
  const e = parseRunRef(pin);
  if (!e) return null;
  try {
    const g = JSON.parse(localStorage.getItem(EVENT_GUEST_KEY) || 'null');
    return g && g.eventId === e.eventId ? g : null;
  } catch { return null; }
}

// On a game inside an event: when the host starts another game of the event (or ends it), send
// this guest back to the event lobby, which forwards to the game that is on now.
export function useFollowEvent(pin) {
  const navigate = useNavigate();
  useEffect(() => {
    const e = parseRunRef(pin);
    const guest = eventGuestFor(pin);
    if (!e || !guest) return undefined;
    return dbWatch(`play/${e.eventId}/currentSlot`, (snap) => {
      const cur = snap.val();
      if (cur && cur !== e.slotId) navigate(`/join?code=${guest.code}`);
    }, () => {});
  }, [pin, navigate]);
}
