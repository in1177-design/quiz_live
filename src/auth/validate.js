import { authTexts as T } from './texts.he.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(v) {
  if (!v.trim()) return T.errors.emailRequired;
  return EMAIL_RE.test(v.trim()) ? '' : T.errors.emailInvalid;
}
export function validatePassword(v, { min = 0 } = {}) {
  if (!v) return T.errors.passwordRequired;
  return min && v.length < min ? T.errors.passwordShort : '';
}
export function validateName(v) { return v.trim() ? '' : T.errors.nameRequired; }

// Maps an AuthError (or anything thrown) to display text.
export function errorText(err) {
  switch (err?.code) {
    case 'auth/invalid-credential': return T.errors.invalidCredentials;
    case 'auth/email-already-in-use': return T.errors.emailInUse;
    case 'auth/network-request-failed': return T.errors.network;
    case 'auth/popup-closed-by-user': return T.errors.googleCancelled;
    default: return T.errors.generic;
  }
}
