// The ONLY file that talks to Firebase Realtime Database and Storage. Everything else in the app
// goes through src/data (this core + paths.js), so changing where data lives (e.g. per-user
// folders) or how access works is a change in this folder, not in every screen.
import { ref, get, set, update, remove, onValue, runTransaction, serverTimestamp as fbServerTimestamp, query, orderByChild, equalTo } from 'firebase/database';
import { ref as sRef, uploadBytes, getDownloadURL, listAll, deleteObject } from 'firebase/storage';
import { db, storage } from '../firebase.js';

// ---- Database (all paths are plain strings built by paths.js) ----

export const dbGet = (path) => get(ref(db, path));
export const dbValue = async (path) => (await get(ref(db, path))).val();
export const dbExists = async (path) => (await get(ref(db, path))).exists();
export const dbSet = (path, value) => set(ref(db, path), value);
export const dbUpdate = (path, fields) => update(ref(db, path), fields);
export const dbRemove = (path) => remove(ref(db, path));
export const dbTransaction = (path, fn) => runTransaction(ref(db, path), fn);

// Live listener; the callback gets the snapshot (use snap.val()). Returns the unsubscribe function (use it as a useEffect cleanup).
export const dbWatch = (path, onSnap, onError) => onValue(ref(db, path), onSnap, onError);

// Children of `root` whose `child` equals `value` (uses the index when the rules define one,
// else reads the list and filters here). Returns { key: value } or {}.
export async function dbFindByChild(root, child, value) {
  try {
    return (await get(query(ref(db, root), orderByChild(child), equalTo(value)))).val() || {};
  } catch {
    const all = (await get(ref(db, root))).val() || {};
    return Object.fromEntries(Object.entries(all).filter(([, v]) => v?.[child] === value));
  }
}

export const serverTimestamp = fbServerTimestamp;
export const watchServerOffset = (cb) => onValue(ref(db, '.info/serverTimeOffset'), (snap) => cb(snap.val() || 0));

// ---- Storage ----

// Uploads a JPEG blob at `path` and returns its download URL.
export async function uploadImage(path, blob) {
  const r = sRef(storage, path);
  await uploadBytes(r, blob, { contentType: 'image/jpeg' });
  return getDownloadURL(r);
}

// Deletes every file under a storage folder (recursively).
export async function deleteStorageFolder(path) {
  const { items, prefixes } = await listAll(sRef(storage, path));
  await Promise.all(items.map((item) => deleteObject(item)));
  await Promise.all(prefixes.map((p) => deleteStorageFolder(p.fullPath)));
}
