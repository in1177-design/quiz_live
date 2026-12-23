// Tests for the unified game data (docs/architecture/unified-data-plan.md, steps 1, 2 and 3).
// Run:  npm test
// By default they run on small made-up games. To run them on every game of a database backup
// (read only, the file is never changed or copied):  QUIZ_BACKUP=<path to backup.json> npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  resolve(specifier, context, next) {
    if (/data\/index\.js$|\/core\.js$|\/owner\.js$/.test(specifier)) return { url: new URL('./data-stub.mjs', import.meta.url).href, shortCircuit: true };
    return next(specifier, context);
  },
});

const { roundTrip, toUnifiedGame, toLegacyGame, buildRun, dbClean, compareGames } = await import('../src/utils/challenge.js');
const { quizSessionRecord } = await import('../src/utils/quizSession.js');
const { questRunRecord } = await import('../src/utils/questRun.js');
const { gamesOfKind } = await import('../src/data/games.js');

// ---- Games to test on
const SAMPLE = {
  quizzes: {
    full: {
      title: 'Sample quiz', coverImageURL: 'https://example.test/c.jpg', joinCode: '111111', order: 2, createdAt: 1000,
      defaultTimeLimit: 20, answerButtonStyle: 'text', questionLayout: 'boxed', manualTimer: true, displayLanguage: 'he',
      closingSlide: { imageURL: 'https://example.test/end.jpg' },
      questions: [
        { text: 'Q1', options: ['a', 'b', 'c', 'd'], correctIndex: 2, timeLimit: 15, imageURL: 'https://example.test/q1.jpg', answerImageURL: 'https://example.test/a1.jpg', answerExplanation: 'because', textTranslated: 'T1', optionsTranslated: ['1', '2', '3', '4'], answerExplanationTranslated: 'E1' },
        { type: 'slide', imageURL: 'https://example.test/s.jpg', imageSize: 'full' },
        { text: 'Q2', options: ['a', 'b', 'c', 'd'], correctIndex: 0, timeLimit: 25 },
      ],
    },
    empty: { title: 'No questions', createdAt: 5, defaultTimeLimit: 25 },
  },
  quests: {
    modern: {
      title: 'Sample quest', joinCode: '222222', createdAt: 2000, order: 1,
      groups: [{ id: 'g1', name: 'Red', color: '#f00' }, { id: 'g2', name: 'Blue', color: '#00f' }],
      settings: { pacing: 'self', scoring: true, taskOrder: 'same', galleryReveal: 'end' },
      tasks: [
        { id: 't1', kind: 'stages', adminTitle: 'Gate', hint: 'a fact', placement: 'first', stages: [
          { id: 's1', type: 'riddle', text: 'Find it', prompt: 'Go there', timed: true },
          { id: 's2', type: 'photo', text: 'Take a photo', description: 'Smile', timed: false },
          { id: 's3', type: 'question', text: 'Q?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'x', answerImageURL: 'https://example.test/x.jpg', timed: true, questionKind: 'choice' },
        ] },
        { id: 't2', kind: 'stages', stages: [{ id: 's4', type: 'photo', text: 'Another' }] },
      ],
    },
    oldTasks: {
      title: 'Old quest', createdAt: 3000, settings: { pacing: 'host' },
      tasks: [
        { id: 'o1', kind: 'question', title: 'Old question', options: ['a', 'b', 'c', 'd'], correctIndex: 3, timed: true },
        { id: 'o2', kind: 'stage', title: 'Old photo', riddle: 'Old riddle', description: 'desc', stage3: { text: 'Part 3', options: ['a', 'b', 'c', 'd'], correctIndex: 0 } },
      ],
    },
  },
};

function loadGames() {
  const path = process.env.QUIZ_BACKUP;
  const out = [];
  if (!path) {
    Object.entries(SAMPLE.quizzes).forEach(([id, g]) => out.push({ where: `sample/quizzes/${id}`, kind: 'quiz', id, game: g }));
    Object.entries(SAMPLE.quests).forEach(([id, g]) => out.push({ where: `sample/quests/${id}`, kind: 'quest', id, game: g }));
    return { out, source: 'sample games' };
  }
  const db = JSON.parse(readFileSync(path, 'utf8'));
  Object.entries(db.games || {}).forEach(([uid, byKind], u) => {
    Object.entries(byKind?.quizzes || {}).forEach(([id, game]) => out.push({ where: `user${u}/quizzes/${id}`, kind: 'quiz', id, game }));
    Object.entries(byKind?.quests || {}).forEach(([id, game]) => out.push({ where: `user${u}/quests/${id}`, kind: 'quest', id, game }));
  });
  // The old flat roots (quizzes/{id}, quests/{id}) hold games of the same shapes.
  Object.entries(db.quizzes || {}).forEach(([id, game]) => out.push({ where: `flat/quizzes/${id}`, kind: 'quiz', id, game }));
  Object.entries(db.quests || {}).forEach(([id, game]) => out.push({ where: `flat/quests/${id}`, kind: 'quest', id, game }));
  return { out, source: `backup file (${out.length} games)` };
}

const { out: GAMES, source } = loadGames();
const stableIds = () => { let n = 0; return () => `id${++n}`; };

// ---- Step 1: old -> new -> old loses nothing
test(`step 1: every game goes old -> new -> old with nothing lost (${source})`, () => {
  assert.ok(GAMES.length > 0, 'no games to test');
  const summary = { quiz: 0, quest: 0, added: new Map() };
  for (const { where, kind, game } of GAMES) {
    const r = roundTrip(kind, game, { newId: stableIds() });
    assert.equal(r.error, undefined, `${where}: ${r.error}`);
    assert.deepEqual(r.lost, [], `${where}: lost values`);
    summary[kind] += 1;
    r.added.forEach((p) => { const k = `${kind}${p.replace(/\/\d+/g, '/#')}`; summary.added.set(k, (summary.added.get(k) || 0) + 1); });
  }
  console.log(`  checked ${summary.quiz} quizzes and ${summary.quest} quests; values lost: 0`);
  console.log(`  defaults added by the copy: ${summary.added.size ? [...summary.added].map(([k, n]) => `${k} x${n}`).join('; ') : 'none'}`);
});

test('step 1: the unified shape is the same for a quiz and a quest', () => {
  for (const { kind, game } of GAMES) {
    const u = toUnifiedGame(kind, game, { newId: stableIds() });
    assert.equal(u.kind, kind);
    assert.equal(u.schema, 2);
    assert.ok(['host', 'self'].includes(u.pacing));
    u.tasks.forEach((t) => { assert.ok(t.id); assert.ok(t.challenges.length >= 1); t.challenges.forEach((c) => assert.ok(c.id && c.type)); });
    if (kind === 'quiz') u.tasks.forEach((t) => assert.equal(t.challenges.length, 1));
  }
});

test('step 1: quiz order and quest task/stage ids are kept', () => {
  for (const { kind, game } of GAMES) {
    const u = toUnifiedGame(kind, game, { newId: stableIds() });
    if (kind === 'quiz') assert.equal(u.tasks.length, (game.questions || []).length);
    else assert.deepEqual(u.tasks.map((t) => [t.id, t.challenges.map((c) => c.id)]), toLegacyGame(u).tasks.map((t) => [t.id, t.stages.map((s) => s.id)]));
  }
  const quest = SAMPLE.quests.modern;
  const u = toUnifiedGame('quest', quest);
  assert.deepEqual(u.tasks.map((t) => [t.id, t.challenges.map((c) => c.id)]), [['t1', ['s1', 's2', 's3']], ['t2', ['s4']]]);
});

test('step 1: an unknown field stops the copy and is reported', () => {
  assert.match(roundTrip('quiz', { title: 'x', surprise: 1 }).error, /unknown field in quiz: surprise/);
  assert.match(roundTrip('quiz', { questions: [{ text: 'q', surprise: 1 }] }).error, /quiz question: surprise/);
  assert.match(roundTrip('quest', { tasks: [{ id: 't', stages: [{ id: 's', type: 'photo', surprise: 1 }] }] }).error, /quest stage: surprise/);
});

test('step 1: a change inside a game is noticed as a loss', () => {
  const q = SAMPLE.quizzes.full;
  const back = toLegacyGame(toUnifiedGame('quiz', q, { newId: stableIds() }));
  back.questions[0].correctIndex = 1;
  assert.deepEqual(compareGames(q, back).lost, ['/questions/0/correctIndex']);
});

// ---- Step 2: one buildRun gives the same live record as the old copies
const NOW = 1700000000000;
const realNow = Date.now;
function withFixedTime(fn) {
  Date.now = () => NOW;
  try { return fn(); } finally { Date.now = realNow; }
}

// The record as the screens built it before: the same literal in the editor, the quiz card,
// the host picker and the remote (copied from the code before step 2).
function oldInlineQuizRecord(quiz, questions) {
  return {
    quizId: quiz.id,
    quiz: {
      title: quiz.title, questions, coverImageURL: quiz.coverImageURL || null,
      answerButtonStyle: quiz.answerButtonStyle || 'text', questionLayout: quiz.questionLayout || 'boxed',
      manualTimer: !!quiz.manualTimer, displayLanguage: quiz.displayLanguage || 'he',
      closingSlide: quiz.closingSlide || null,
    },
    status: 'lobby', currentIndex: -1, questionStartedAt: null, players: {}, answers: {}, createdAt: Date.now(),
  };
}

test(`step 2: buildRun gives the same record as the old code, field by field (${source})`, () => {
  let quizzes = 0; let quests = 0;
  withFixedTime(() => {
    for (const { where, kind, id, game } of GAMES) {
      const withId = { ...game, id };
      const unified = { ...toUnifiedGame(kind, game, { newId: stableIds() }), id };
      if (kind === 'quiz') {
        const old = dbClean(oldInlineQuizRecord(withId, game.questions || []));
        assert.deepEqual(dbClean(buildRun(withId, 'quiz', id)), old, `${where}: old shape in`);
        assert.deepEqual(dbClean(buildRun(unified)), old, `${where}: new shape in`);
        assert.deepEqual(dbClean(quizSessionRecord(withId)), old, `${where}: event path`);
        quizzes += 1;
      } else {
        const old = dbClean(questRunRecord(withId));
        assert.deepEqual(dbClean(buildRun(withId, 'quest', id)), old, `${where}: old shape in`);
        assert.deepEqual(dbClean(buildRun(unified)), old, `${where}: new shape in`);
        quests += 1;
      }
    }
  });
  console.log(`  compared ${quizzes} quiz records and ${quests} quest records (old shape in, new shape in)`);
});

test('step 2: a run keeps the quiz question order', () => {
  const quiz = SAMPLE.quizzes.full;
  const run = buildRun({ ...toUnifiedGame('quiz', quiz), id: 'x' });
  assert.deepEqual(run.quiz.questions.map((q) => q.text ?? q.type), ['Q1', 'slide', 'Q2']);
  assert.equal(run.status, 'lobby');
  assert.equal(run.currentIndex, -1);
});

// ---- Step 3: one reader for games, new place first, old folders as the fallback
test('step 3: the reader finds games in the old folders and skips them as game ids', () => {
  const node = { quizzes: { a: SAMPLE.quizzes.full }, quests: { b: SAMPLE.quests.modern } };
  assert.deepEqual(Object.keys(gamesOfKind(node, 'quiz')), ['a']);
  assert.deepEqual(Object.keys(gamesOfKind(node, 'quest')), ['b']);
  assert.deepEqual(gamesOfKind(node, 'quiz').a, SAMPLE.quizzes.full);
  assert.deepEqual(gamesOfKind(undefined, 'quiz'), {});
});

test('step 3: a game in the new place is read back in the old shape, and wins over the old copy', () => {
  const quiz = SAMPLE.quizzes.full;
  const quest = SAMPLE.quests.modern;
  const node = {
    quizzes: { a: { title: 'stale copy' } },
    a: toUnifiedGame('quiz', quiz),
    b: toUnifiedGame('quest', quest),
  };
  assert.deepEqual(Object.keys(gamesOfKind(node, 'quiz')), ['a']);
  assert.deepEqual(dbClean(gamesOfKind(node, 'quiz').a), dbClean(quiz));
  assert.deepEqual(dbClean(gamesOfKind(node, 'quest').b), dbClean(quest));
});

test(`step 3: the reader returns exactly the old folders' games (${source})`, { skip: !process.env.QUIZ_BACKUP }, () => {
  const db = JSON.parse(readFileSync(process.env.QUIZ_BACKUP, 'utf8'));
  let n = 0;
  Object.values(db.games || {}).forEach((node) => {
    assert.deepEqual(gamesOfKind(node, 'quiz'), node.quizzes || {});
    assert.deepEqual(gamesOfKind(node, 'quest'), node.quests || {});
    n += Object.keys(node.quizzes || {}).length + Object.keys(node.quests || {}).length;
  });
  console.log(`  reader output equals the saved games for ${n} games`);
});
