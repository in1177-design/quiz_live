// Real sign-in (Firebase Authentication). Same interface as the mock in authStub.js, so the
// screens in src/pages/auth/ work with either one:
//   signInWithEmail(email, password) -> user      signUpWithEmail({ name, email, password }) -> user
//   signInWithGoogle() -> user                    sendPasswordReset(email) -> void
//   signOut() -> void                             onAuthChange(cb) -> unsubscribe        getUser() -> user | null
// user = { uid, email, name, photoURL }. Failures are thrown as AuthError with the Firebase `code`.
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail, signOut as fbSignOut, updateProfile,
  signInAnonymously,
} from 'firebase/auth';
import { app } from '../firebase.js';
import { AuthError } from './authStub.js';

const fbAuth = getAuth(app);
fbAuth.languageCode = 'he';

const toUser = (u) => (u ? { uid: u.uid, email: u.email, name: u.displayName || (u.email || '').split('@')[0], photoURL: u.photoURL || null, anonymous: u.isAnonymous } : null);

// Firebase errors carry `code` ('auth/wrong-password', ...). Old and new codes are folded into the
// small set validate.js errorText() knows.
const CODE_MAP = {
  'auth/wrong-password': 'auth/invalid-credential',
  'auth/user-not-found': 'auth/invalid-credential',
  'auth/invalid-login-credentials': 'auth/invalid-credential',
  'auth/cancelled-popup-request': 'auth/popup-closed-by-user',
};
async function wrap(fn) {
  try { return await fn(); } catch (err) {
    console.error(err);
    throw new AuthError(CODE_MAP[err?.code] || err?.code || 'auth/unknown');
  }
}

export const firebaseAuth = {
  isStub: false,
  getUser: () => toUser(fbAuth.currentUser),
  onAuthChange(cb) { return onAuthStateChanged(fbAuth, (u) => cb(toUser(u))); },
  signInWithEmail: (email, password) => wrap(async () => toUser((await signInWithEmailAndPassword(fbAuth, email.trim(), password)).user)),
  signUpWithEmail: ({ name, email, password }) => wrap(async () => {
    const { user } = await createUserWithEmailAndPassword(fbAuth, email.trim(), password);
    if (name) await updateProfile(user, { displayName: name });
    return toUser(user);
  }),
  signInWithGoogle: () => wrap(async () => toUser((await signInWithPopup(fbAuth, new GoogleAuthProvider())).user)),
  sendPasswordReset: (email) => wrap(() => sendPasswordResetEmail(fbAuth, email.trim())),
  signOut: () => wrap(() => fbSignOut(fbAuth)),
};

// Players (guests) get a transparent anonymous id, so security rules can tie answers to their own
// group. Needs "Anonymous" turned on in Firebase console > Authentication. Not called anywhere yet;
// it will be called when a guest joins, once the new rules are approved.
export async function ensureGuestId() {
  if (fbAuth.currentUser) return fbAuth.currentUser.uid;
  return (await signInAnonymously(fbAuth)).user.uid;
}
