// Tests for step 4 of docs/architecture/unified-data-plan.md: the one game writer (src/data/gameWrite.js).
// They run on an in-memory database (tests/memdb.mjs): no Firebase, nothing real is read or written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mem, updateGame, updateQuizQuestion, deleteGame, whereIsGame, readGame, assignJoinCode, duplicateItem, toUnifiedGame, UID, QUIZ, QUEST, BAD_QUIZ, quizSettings, quizQuestions, questSettings, questTasks, fresh, node, sameGame } from './mem-setup.mjs';

// ---- Step 4: one writer
test('step 4: a game still in the old folder is saved there, exactly as before', async () => {
  fresh({ games: { [UID]: { quizzes: { q1: QUIZ }, quests: { z1: QUEST } } } });
  await updateGame('quiz', 'q1', { title: 'Renamed', coverImageURL: null });
  await updateGame('quest', 'z1', { tasks: questTasks().tasks });
  await updateQuizQuestion('q1', 0, { text: 'Q1 changed', imageURL: null });
  const db = mem.__snapshot();
  assert.equal(db.games[UID].quizzes.q1.title, 'Renamed');
  assert.equal(db.games[UID].quizzes.q1.questions[0].text, 'Q1 changed');
  assert.equal(db.games[UID].quizzes.q1.questions[0].imageURL, undefined);
  assert.equal(db.games[UID].quests.z1.tasks[0].id, 'a1');
  assert.deepEqual(Object.keys(db.games[UID]).sort(), ['quests', 'quizzes'], 'nothing was written to the new place');
});

test('step 4: a brand new quiz is created in the new place, and every editor save goes there', async () => {
  fresh();
  await updateGame('quiz', 'n1', quizSettings('New quiz'));
  await updateGame('quiz', 'n1', quizQuestions());
  await updateGame('quiz', 'n1', { title: 'New quiz renamed', defaultTimeLimit: 30 });
  await updateQuizQuestion('n1', 0, { text: 'N1 changed', answerExplanation: 'why' });
  await updateGame('quiz', 'n1', { order: -5 });
  const g = await node(`games/${UID}/n1`);
  assert.equal(g.kind, 'quiz'); assert.equal(g.schema, 2); assert.equal(g.pacing, 'host');
  assert.ok(g.updatedAt > 0);
  assert.equal(g.tasks.length, 2);
  const old = await readGame('quiz', 'n1');
  assert.equal(old.title, 'New quiz renamed'); assert.equal(old.defaultTimeLimit, 30); assert.equal(old.order, -5);
  assert.equal(old.questions[0].text, 'N1 changed'); assert.equal(old.questions[0].answerExplanation, 'why');
  assert.equal(old.questions[1].type, 'slide');
  assert.equal(await node(`games/${UID}/quizzes`), null);
  assert.equal(await whereIsGame('quiz', 'n1'), 'new');
});

test('step 4: a brand new quest is created in the new place', async () => {
  fresh();
  await updateGame('quest', 'n2', questSettings('New quest'));
  await updateGame('quest', 'n2', questTasks());
  await updateGame('quest', 'n2', { settings: { pacing: 'host', scoring: false } });
  const g = await node(`games/${UID}/n2`);
  assert.equal(g.kind, 'quest'); assert.equal(g.pacing, 'host');
  const back = await readGame('quest', 'n2');
  assert.equal(back.settings.pacing, 'host'); assert.equal(back.tasks[0].stages[1].correctIndex, 0);
  assert.equal(back.tasks[0].stages[0].id, 'x1');
  assert.equal(await node(`games/${UID}/quests`), null);
});

test('step 4: quiz questions keep their ids when a quiz in the new place is edited', async () => {
  fresh();
  await updateGame('quiz', 'n1', quizSettings('T'));
  await updateGame('quiz', 'n1', quizQuestions());
  const before = await node(`games/${UID}/n1`);
  await updateGame('quiz', 'n1', { title: 'T2' });
  await updateQuizQuestion('n1', 1, { imageSize: 'full' });
  const after = await node(`games/${UID}/n1`);
  assert.deepEqual(after.tasks.map((t) => [t.id, t.challenges[0].id]), before.tasks.map((t) => [t.id, t.challenges[0].id]));
  assert.ok(after.updatedAt > before.updatedAt);
});

test('step 4: a game that does not fit the new shape is still saved, in the old folder', async () => {
  fresh();
  const log = console.error; console.error = () => {};
  try { await updateGame('quiz', 'odd', BAD_QUIZ); } finally { console.error = log; }
  assert.equal(await whereIsGame('quiz', 'odd'), 'old');
  assert.equal((await node(`games/${UID}/quizzes/odd`)).secretNote, 'x');
});

test('step 4: join code is saved on the game (old or new place) and the code index is untouched by the writer', async () => {
  const { joinCode: _drop, ...noCode } = QUIZ; // eslint-disable-line no-unused-vars
  fresh({ games: { [UID]: { quizzes: { q1: noCode } } } });
  await updateGame('quiz', 'n1', quizSettings('N'));
  await assignJoinCode('quiz', 'q1', '333333', 'Old quiz');
  await assignJoinCode('quiz', 'n1', '444444', 'N');
  assert.equal(await node(`games/${UID}/quizzes/q1/joinCode`), '333333');
  assert.equal(await node(`games/${UID}/n1/joinCode`), '444444');
  assert.deepEqual(await node('pins/444444'), { ownerUid: UID, kind: 'quiz', gameId: 'n1', title: 'N' });
});

test('step 4: delete of a copied game removes the new game and its codes, keeps the old one, writes a marker', async () => {
  fresh({ games: { [UID]: { quizzes: { q1: QUIZ }, quests: { z1: QUEST } } }, pins: { 111111: { gameId: 'q1' }, 222222: { gameId: 'z1' } } });
  await mem.dbSet(`games/${UID}/q1`, toUnifiedGame('quiz', QUIZ));
  await deleteGame('quiz', 'q1');
  assert.equal(await node(`games/${UID}/q1`), null);
  assert.ok(await node(`games/${UID}/quizzes/q1`), 'the old folder is kept for the review');
  assert.equal((await node(`games/${UID}/deletedGames/q1`)).kind, 'quiz');
  assert.equal(await readGame('quiz', 'q1'), null);
  assert.equal(await node('pins/111111'), null);
  assert.ok(await node(`games/${UID}/quests/z1`), 'the other game is untouched');
  assert.ok(await node('pins/222222'));
});

test('step 4: duplicate makes a new game in the new structure and leaves the source alone', async () => {
  fresh({ games: { [UID]: { quizzes: { q1: QUIZ }, quests: { z1: QUEST } } } });
  const q = await duplicateItem('quiz', 'q1');
  const z = await duplicateItem('quest', 'z1');
  const dq = await node(`games/${UID}/${q}`); const dz = await node(`games/${UID}/${z}`);
  assert.equal(dq.schema, 2); assert.equal(dz.schema, 2);
  assert.equal(dq.joinCode, undefined); assert.equal(dq.order, undefined);
  const copy = await readGame('quiz', q);
  assert.equal(copy.title, 'Old quiz (עותק)'); sameGame(copy.questions, QUIZ.questions);
  assert.equal((await readGame('quest', z)).tasks[0].stages[1].id, 's2');
  sameGame(await node(`games/${UID}/quizzes/q1`), QUIZ);
});


test('delete of an old game that was not copied: the old folder is cleared, no marker', async () => {
  fresh({ games: { [UID]: { quizzes: { q1: QUIZ }, quests: { z1: QUEST } } }, pins: { 111111: { gameId: 'q1' } } });
  await deleteGame('quiz', 'q1');
  assert.equal(await node(`games/${UID}/quizzes/q1`), null);
  assert.equal(await node(`games/${UID}/deletedGames`), null);
  assert.equal(await node('pins/111111'), null);
  assert.ok(await node(`games/${UID}/quests/z1`));
});

test('delete of a game that exists only in the new place: removed, no marker', async () => {
  fresh({ games: { [UID]: {} } });
  await updateGame('quiz', 'n1', quizSettings('N'));
  await deleteGame('quiz', 'n1');
  assert.equal(await node(`games/${UID}/n1`), null);
  assert.equal(await node(`games/${UID}/deletedGames`), null);
});
