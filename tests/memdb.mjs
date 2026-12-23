// A small in-memory stand-in for the Realtime Database, for the Node tests (no Firebase, no network,
// nothing real is touched). It keeps the rules of the real one that matter here: a null removes a
// value, empty lists and objects are not kept, `undefined` is an error, update() accepts "a/b" paths,
// and a transaction function may return undefined to cancel.
let root = {};

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
function norm(v, where = '') {
  if (v === undefined) throw new Error(`value contains undefined at ${where || '/'}`);
  if (Array.isArray(v)) {
    const out = v.map((x, i) => norm(x, `${where}/${i}`));
    return out.some((x) => x !== null) ? out : null;
  }
  if (v && typeof v === 'object') {
    const out = {};
    Object.entries(v).forEach(([k, x]) => { const n = norm(x, `${where}/${k}`); if (n !== null) out[k] = n; });
    return Object.keys(out).length ? out : null;
  }
  return v;
}
const parts = (path) => String(path).split('/').filter(Boolean);
function read(path) {
  let cur = root;
  for (const p of parts(path)) { if (cur === null || typeof cur !== 'object' || !(p in cur)) return null; cur = cur[p]; }
  return cur;
}
function write(path, value) {
  const ps = parts(path);
  const v = norm(value, path);
  if (!ps.length) { root = v || {}; return; }
  let cur = root;
  for (let i = 0; i < ps.length - 1; i += 1) {
    if (cur[ps[i]] === null || typeof cur[ps[i]] !== 'object') { if (v === null) return; cur[ps[i]] = {}; }
    cur = cur[ps[i]];
  }
  const last = ps[ps.length - 1];
  if (v === null) delete cur[last]; else cur[last] = v;
  prune(root);
}
function prune(o) {
  if (!o || typeof o !== 'object') return;
  Object.keys(o).forEach((k) => { prune(o[k]); if (o[k] && typeof o[k] === 'object' && !Object.keys(o[k]).length) delete o[k]; });
}

export const __load = (data) => { root = clone(norm(data)) || {}; };
export const __snapshot = () => clone(root);
export const dbValue = async (path) => clone(read(path));
export const dbExists = async (path) => read(path) !== null;
export const dbGet = async (path) => { const v = clone(read(path)); return { val: () => v, exists: () => v !== null }; };
export const dbSet = async (path, value) => write(path, value);
export const dbRemove = async (path) => write(path, null);
export const dbUpdate = async (path, fields) => { Object.entries(fields).forEach(([k, v]) => write(`${path}/${k}`, v)); };
export const dbTransaction = async (path, fn) => {
  const next = fn(clone(read(path)));
  if (next === undefined) return { committed: false };
  write(path, next);
  return { committed: true };
};
export const dbWatch = () => { throw new Error('not in tests'); };
export const deleteStorageFolder = () => { throw new Error('storage is not available in tests'); };
