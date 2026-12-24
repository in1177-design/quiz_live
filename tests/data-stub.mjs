// Stands in for src/data/index.js when the tests run in Node (the real one needs Firebase and the
// browser). The code under test only uses these names when it talks to the database, which the
// tests never do.
const no = () => { throw new Error('the database is not available in tests'); };
export const dbGet = no;
export const dbSet = no;
export const dbUpdate = no;
export const dbValue = no;
export const dbExists = no;
export const dbWatch = no;
export const currentUid = () => globalThis.__testUid || 'test-user';
export const deleteStorageFolder = no;
export const runPhotoFolder = no;
export const runPath = (pin) => `questRuns/${pin}`;
export const sessionPath = (pin) => `sessions/${pin}`;
export const parseRunRef = () => null;
export const legacyRunPhotoFolder = no;
