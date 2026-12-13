// Copies old data to the new per-user layout. DRY RUN unless --apply is passed. Never deletes anything.
//   node scripts/migrate-copy.mjs --owner <uid> --db <databaseURL> --key <serviceAccount.json> [--apply]
// Needs: npm i --no-save firebase-admin
// Mapping: quizzes/{id} -> games/{owner}/{id} (type 'quiz'); quests/{id} -> games/{owner}/{id} (type 'quest');
//          sessions/{pin} + questRuns/{pin} -> events/{pin} (kept as-is under `legacy`, type set in meta);
//          each game's joinCode -> pins/{joinCode}. A JSON backup of every old root is written first.
import { readFileSync, writeFileSync } from 'node:fs';
import admin from 'firebase-admin';

const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const apply = process.argv.includes('--apply');
const owner = arg('owner'), url = arg('db'), key = arg('key');
if (!owner || !url || !key) { console.error('need --owner --db --key'); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(readFileSync(key, 'utf8'))), databaseURL: url });
const db = admin.database();
const read = async (p) => (await db.ref(p).get()).val() || {};

const [quizzes, quests, sessions, runs] = await Promise.all(['quizzes', 'quests', 'sessions', 'questRuns'].map(read));
writeFileSync(`backup-${Date.now()}.json`, JSON.stringify({ quizzes, quests, sessions, questRuns: runs }));

const updates = {};
const pinOf = (type, id, g) => { if (g.joinCode) updates[`pins/${g.joinCode}`] = { ownerUid: owner, gameId: id, type, title: g.title || '' }; };
for (const [id, g] of Object.entries(quizzes)) { updates[`games/${owner}/${id}`] = { ...g, type: 'quiz', ownerUid: owner }; pinOf('quiz', id, g); }
for (const [id, g] of Object.entries(quests)) { updates[`games/${owner}/${id}`] = { ...g, type: 'quest', ownerUid: owner }; pinOf('quest', id, g); }
for (const [pin, e] of Object.entries(sessions)) updates[`events/${pin}`] = { meta: { ownerUid: owner, type: 'quiz' }, legacy: e };
for (const [pin, e] of Object.entries(runs)) updates[`events/${pin}`] = { meta: { ownerUid: owner, type: 'quest' }, legacy: e };

console.log(`quizzes ${Object.keys(quizzes).length}, quests ${Object.keys(quests).length}, sessions ${Object.keys(sessions).length}, runs ${Object.keys(runs).length} -> ${Object.keys(updates).length} paths`);
if (!apply) { console.log('dry run, nothing written. Backup file written locally.'); process.exit(0); }
await db.ref().update(updates);
console.log('copied. Old data left in place.');
process.exit(0);
