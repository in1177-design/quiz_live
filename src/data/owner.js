// Who is signed in right now. Owner screens (admin, editors, host) sit behind AccountGate, so by
// the time they read or write data this is always known. Guests use pins/ and sessions/, which do
// not need an owner.
import { auth } from '../auth/index.js';

export function currentUid() {
  const u = auth.getUser();
  if (!u || u.anonymous) throw new Error('not signed in');
  return u.uid;
}

// The uid of whoever is signed in, guests (anonymous) included. Event participants use this.
export function currentAnyUid() {
  const u = auth.getUser();
  if (!u) throw new Error('no user');
  return u.uid;
}
