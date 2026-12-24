// Tests for step 5 of docs/architecture/unified-data-plan.md: the one-time copy to the new place and the
// copy back (src/data/gameCopy.js). They run on an in-memory database (tests/memdb.mjs): no Firebase,
// nothing real is read or written. By default they run on small made-up games. To also run copy -> check ->
// copy back on every user in a database backup file (read only, the file is never changed or copied):
//   QUIZ_BACKUP=<path to backup.json> npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mem, updateGame, readGame, readUserGames, UID, QUIZ, QUEST, oldTasksQuest, BAD_QUIZ, questSettings, fresh, node, sameGame } from './mem-setup.mjs';
const { copyGamesToNewPlace, copyGamesBack, fingerprint } = await import('../src/data/gameCopy.js');

// ---- Step 5: copy, check, copy back
const OLD_DB = () => ({
  games: { [UID]: { quizzes: { q1: QUIZ, bad: BAD_QUIZ }, quests: { z1: QUEST, z2: oldTasksQuest } }, other: { quizzes: { x: QUIZ } } },
  pins: { 111111: { ownerUid: UID, kind: 'quiz', gameId: 'q1', title: 'Old quiz' }, 222222: { ownerUid: UID, kind: 'quest', gameId: 'z1', title: 'Old quest' } },
  sessions: { 111111: { live: true } },
});

test('step 5: the dry run only reports', async () => {
  fresh(OLD_DB()); const before = mem.__snapshot();
  const r = await copyGamesToNewPlace({ dryRun: true });
  assert.deepEqual(mem.__snapshot(), before);
  assert.deepEqual(r.counts, { copy: 3, stopped: 1 });
  const bad = r.rows.find((x) => x.id === 'bad');
  assert.match(bad.problems[0], /secretNote/);
  assert.ok(r.rows.find((x) => x.id === 'z2').added.length > 0, 'defaults added by the copy are reported');
});

test('step 5: copy writes the new place, never changes the old data, pins or other users', async () => {
  fresh(OLD_DB()); const before = mem.__snapshot();
  const r = await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  assert.deepEqual(r.counts, { copy: 3, stopped: 1 });
  const after = mem.__snapshot();
  assert.deepEqual(after.games[UID].quizzes, before.games[UID].quizzes);
  assert.deepEqual(after.games[UID].quests, before.games[UID].quests);
  assert.deepEqual(after.pins, before.pins); assert.deepEqual(after.sessions, before.sessions); assert.deepEqual(after.games.other, before.games.other);
  assert.equal(after.games[UID].bad, undefined, 'a game that failed the check is not copied');
  const g = after.games[UID].q1;
  assert.equal(g.migratedFrom.hash, fingerprint(QUIZ)); assert.equal(g.migratedFrom.at, 5000); assert.equal(g.joinCode, '111111');
  // The screens read exactly what they read before.
  sameGame(await readGame('quiz', 'q1'), QUIZ);
  sameGame(await readGame('quest', 'z1'), QUEST);
  const list = await readUserGames(UID);
  assert.deepEqual(list.quizzes.map((x) => x.id).sort(), ['bad', 'q1']);
  assert.deepEqual(list.quests.map((x) => x.id).sort(), ['z1', 'z2']);
});

test('step 5: a second copy changes nothing', async () => {
  fresh(OLD_DB());
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  const once = mem.__snapshot();
  const r = await copyGamesToNewPlace({ dryRun: false, now: 9000 });
  assert.deepEqual(mem.__snapshot(), once);
  assert.deepEqual(r.counts, { exists: 3, stopped: 1 });
});

test('step 5: a game edited in the new place is never overwritten by a new copy', async () => {
  fresh(OLD_DB());
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  await updateGame('quiz', 'q1', { title: 'Edited' });
  await copyGamesToNewPlace({ dryRun: false, now: 9000 });
  assert.equal((await readGame('quiz', 'q1')).title, 'Edited');
});

test('step 5: copy back with nothing edited gives the database exactly as it was', async () => {
  fresh(OLD_DB()); const before = mem.__snapshot();
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  const dry = await copyGamesBack({ dryRun: true });
  assert.deepEqual(dry.counts, { remove: 3 });
  await copyGamesBack({ dryRun: false });
  assert.deepEqual(mem.__snapshot(), before);
  const again = mem.__snapshot();
  const r2 = await copyGamesBack({ dryRun: false });
  assert.deepEqual(r2.rows, []); assert.deepEqual(mem.__snapshot(), again);
});

test('step 5: copy back brings edits and new games to the old place, then removes the new copies', async () => {
  fresh(OLD_DB());
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  await updateGame('quiz', 'q1', { title: 'Edited' });
  await updateGame('quest', 'brandnew', questSettings('Fresh'));
  const dry = await copyGamesBack({ dryRun: true });
  assert.deepEqual(dry.counts, { back: 2, remove: 2 });
  await copyGamesBack({ dryRun: false });
  const db = mem.__snapshot();
  assert.equal(db.games[UID].quizzes.q1.title, 'Edited');
  assert.equal(db.games[UID].quizzes.q1.questions.length, 3);
  assert.equal(db.games[UID].quests.brandnew.title, 'Fresh');
  assert.deepEqual(Object.keys(db.games[UID]).sort(), ['quests', 'quizzes']);
  sameGame(db.games[UID].quests.z1, QUEST);
});

test('step 5: a game changed in both places is left alone and reported', async () => {
  fresh(OLD_DB());
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  await updateGame('quiz', 'q1', { title: 'Edited new' });
  await mem.dbUpdate(`games/${UID}/quizzes/q1`, { title: 'Edited old (stale tab)' });
  const r = await copyGamesBack({ dryRun: false });
  assert.equal(r.rows.find((x) => x.id === 'q1').status, 'conflict');
  assert.equal(await node(`games/${UID}/quizzes/q1/title`), 'Edited old (stale tab)');
  assert.equal(await node(`games/${UID}/q1/title`), 'Edited new');
});

// ---- On a real backup file (only with QUIZ_BACKUP): copy, check, copy back, same database; second run no change
test('step 5: on the backup: dry run, copy, check, copy back = the backup again; second run changes nothing', { skip: !process.env.QUIZ_BACKUP }, async () => {
  const backup = JSON.parse(readFileSync(process.env.QUIZ_BACKUP, 'utf8'));
  fresh(backup); const initial = mem.__snapshot();
  let games = 0; let stopped = 0;
  for (const [uid, folders] of Object.entries(initial.games || {})) {
    globalThis.__testUid = uid;
    const dry = await copyGamesToNewPlace({ dryRun: true });
    assert.deepEqual(mem.__snapshot(), initial, 'the dry run wrote something');
    const r = await copyGamesToNewPlace({ dryRun: false, now: 7000 });
    stopped += r.rows.filter((x) => x.status === 'stopped').length;
    assert.deepEqual(dry.rows.map((x) => [x.id, x.status]), r.rows.map((x) => [x.id, x.status]), 'the dry run and the copy report the same');
    const afterCopy = mem.__snapshot();
    for (const [kind, folder] of [['quiz', 'quizzes'], ['quest', 'quests']]) {
      for (const [id, game] of Object.entries(folders[folder] || {})) {
        games += 1;
        assert.deepEqual(afterCopy.games[uid][folder][id], game, `${id}: the old game changed`);
        if (afterCopy.games[uid][id]) sameGame(await readGame(kind, id), game);
      }
    }
    assert.deepEqual((await copyGamesToNewPlace({ dryRun: false, now: 8000 })).rows.filter((x) => x.status === 'copy'), [], 'the second copy copied something');
    assert.deepEqual(mem.__snapshot(), afterCopy, 'the second copy changed the database');
    await copyGamesBack({ dryRun: false });
  }
  assert.deepEqual(mem.__snapshot(), initial, 'after the copy back the database is not the backup');
  const again = mem.__snapshot();
  globalThis.__testUid = Object.keys(initial.games)[0];
  await copyGamesBack({ dryRun: false });
  assert.deepEqual(mem.__snapshot(), again);
  console.log(`  backup: ${games} games in ${Object.keys(initial.games).length} users, ${stopped} stopped by a check; database identical to the backup after the copy back`);
  globalThis.__testUid = UID;
});

test('fingerprint does not depend on key order, and changes with content', () => {
  assert.equal(fingerprint({ a: 1, b: { c: 2, d: [1, 2] } }), fingerprint({ b: { d: [1, 2], c: 2 }, a: 1 }));
  assert.notEqual(fingerprint({ a: 1 }), fingerprint({ a: 2 }));
});

// ---- Deleting a game that was copied: a "deleted" marker, the old folder is kept (step 7 review)
const { deleteGame } = await import('../src/data/gameWrite.js');
const copiedThenDeleted = async () => {
  fresh(OLD_DB());
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  await deleteGame('quiz', 'q1');
};

test('delete of a copied game: new game removed, marker written, old game and other games untouched, codes removed', async () => {
  fresh(OLD_DB());
  await copyGamesToNewPlace({ dryRun: false, now: 5000 });
  const before = mem.__snapshot();
  await deleteGame('quiz', 'q1');
  const after = mem.__snapshot();
  assert.equal(after.games[UID].q1, undefined);
  assert.equal(after.games[UID].deletedGames.q1.kind, 'quiz');
  assert.equal(typeof after.games[UID].deletedGames.q1.at, 'number');
  assert.deepEqual(after.games[UID].quizzes, before.games[UID].quizzes, 'the old folder did not change');
  assert.deepEqual(after.games[UID].z1, before.games[UID].z1);
  assert.equal(after.pins['111111'], undefined, 'its join code is removed');
  assert.ok(after.pins['222222']);
});

test('delete of a copied game: the readers do not show it and do not fall back to the old one', async () => {
  await copiedThenDeleted();
  assert.equal(await readGame('quiz', 'q1'), null);
  const list = await readUserGames(UID);
  assert.deepEqual(list.quizzes.map((x) => x.id).sort(), ['bad']);
  assert.deepEqual(list.quests.map((x) => x.id).sort(), ['z1', 'z2']);
  const { gamesOfKind } = await import('../src/data/games.js');
  assert.deepEqual(Object.keys(gamesOfKind(mem.__snapshot().games[UID], 'quiz')), ['bad']);
  assert.equal(await mem.dbExists(`games/${UID}/quizzes/q1`), true);
});

test('delete of a copied game: copy back does not bring it back, does not remove the marker, and reports it', async () => {
  await copiedThenDeleted();
  const r = await copyGamesBack({ dryRun: false });
  const row = r.rows.find((x) => x.id === 'q1');
  assert.equal(row.status, 'deleted');
  const db = mem.__snapshot();
  assert.equal(db.games[UID].deletedGames.q1.kind, 'quiz');
  assert.ok(db.games[UID].quizzes.q1, 'the old game stays');
  assert.equal(db.games[UID].q1, undefined);
  assert.equal((await copyGamesBack({ dryRun: true })).rows.find((x) => x.id === 'q1').status, 'deleted');
});

test('delete of a copied game: the dry run and the copy do not copy it again', async () => {
  await copiedThenDeleted();
  const dry = await copyGamesToNewPlace({ dryRun: true });
  assert.equal(dry.rows.find((x) => x.id === 'q1').status, 'deleted');
  const before = mem.__snapshot();
  const r = await copyGamesToNewPlace({ dryRun: false, now: 9000 });
  assert.equal(r.rows.find((x) => x.id === 'q1').status, 'deleted');
  assert.deepEqual(mem.__snapshot(), before);
  assert.equal(await readGame('quiz', 'q1'), null);
});
