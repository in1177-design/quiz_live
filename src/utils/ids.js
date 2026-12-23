import { dbGet } from '../data/core.js';
import { sessionPath } from '../data/paths.js';

export function generatePin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function generateId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// A quiz's permanent join code (used as its session id). Checked against active
// sessions so it never collides with another quiz's live game.
export async function generateUniqueSessionCode() {
  let code = generatePin();
  for (let i = 0; i < 5; i++) {
    const snap = await dbGet(sessionPath(code));
    if (!snap.exists()) break;
    code = generatePin();
  }
  return code;
}

// A game started inside an event is joined with the event's code, through the event lobby.
export const eventJoinUrl = (code) => `${window.location.origin}${window.location.pathname}#/join?code=${code}`;

export function joinUrl(pin) {
  return `${window.location.origin}${window.location.pathname}#/play?pin=${pin}`;
}
