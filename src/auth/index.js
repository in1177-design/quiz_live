// The app's auth service. Real Firebase by default; set VITE_MOCK_AUTH=1 in .env to use the in-memory mock.
import { auth as stub } from './authStub.js';
import { firebaseAuth, ensureGuestId as fbEnsureGuestId } from './firebaseAuth.js';

const mock = import.meta.env.VITE_MOCK_AUTH === '1';
export const auth = mock ? stub : firebaseAuth;
export { AuthError } from './authStub.js';

// Guests get a silent anonymous id when they join (never blocks joining if it fails).
export async function ensureGuestId() {
  if (mock) return null;
  try { return await fbEnsureGuestId(); } catch (err) { console.error('guest id failed', err); return null; }
}
