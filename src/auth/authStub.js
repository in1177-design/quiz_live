// Mock auth layer (STUB). No network, no Firebase, no real Google. Everything lives in memory and resets on reload.
// The screens only use this interface, so it can be swapped for Firebase Auth later without touching them:
//   signInWithEmail(email, password) -> user      signUpWithEmail({ name, email, password }) -> user
//   signInWithGoogle() -> user                    sendPasswordReset(email) -> void
//   signOut() -> void                             onAuthChange(cb) -> unsubscribe        getUser() -> user | null
// Failures are thrown as AuthError with a stable `code` (matches Firebase codes loosely) that the UI maps to text.
export class AuthError extends Error {
  constructor(code) { super(code); this.code = code; }
}

const DELAY = 700;
const wait = (ms = DELAY) => new Promise((r) => setTimeout(r, ms));

export function createAuthStub({ delay = DELAY } = {}) {
  let user = null;
  const listeners = new Set();
  const accounts = new Map([['demo@example.com', { name: 'דנה', password: 'password1' }]]);
  const set = (u) => { user = u; listeners.forEach((cb) => cb(user)); };

  return {
    isStub: true,
    getUser: () => user,
    onAuthChange(cb) { listeners.add(cb); cb(user); return () => listeners.delete(cb); },
    async signInWithEmail(email, password) {
      await wait(delay);
      if (/offline/i.test(email)) throw new AuthError('auth/network-request-failed');
      const a = accounts.get(email.trim().toLowerCase());
      if (!a || a.password !== password) throw new AuthError('auth/invalid-credential');
      set({ uid: 'stub-' + email, email, name: a.name });
      return user;
    },
    async signUpWithEmail({ name, email, password }) {
      await wait(delay);
      if (/offline/i.test(email)) throw new AuthError('auth/network-request-failed');
      const key = email.trim().toLowerCase();
      if (accounts.has(key)) throw new AuthError('auth/email-already-in-use');
      accounts.set(key, { name, password });
      set({ uid: 'stub-' + key, email: key, name });
      return user;
    },
    async signInWithGoogle() {
      await wait(delay);
      set({ uid: 'stub-google', email: 'google.user@example.com', name: 'משתמשת Google' });
      return user;
    },
    async sendPasswordReset(email) {
      await wait(delay);
      if (/offline/i.test(email)) throw new AuthError('auth/network-request-failed');
      // Real services answer the same way whether or not the account exists.
    },
    async signOut() { await wait(100); set(null); },
  };
}

export const auth = createAuthStub();
