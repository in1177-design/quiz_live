// Shared by the write tests and the copy tests: the module hooks that swap Firebase for the in-memory
// database (tests/memdb.mjs), the code under test, and the made-up games.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (/\/core\.js$/.test(specifier)) return { url: new URL('./memdb.mjs', import.meta.url).href, shortCircuit: true };
    if (/\/owner\.js$/.test(specifier)) return { url: new URL('./data-stub.mjs', import.meta.url).href, shortCircuit: true };
    if (/data\/index\.js$/.test(specifier)) return { url: new URL('./data-index-mem.mjs', import.meta.url).href, shortCircuit: true };
    return next(specifier, context);
  },
});

export const mem = await import('./memdb.mjs');
export const { updateGame, updateQuizQuestion, deleteGame, whereIsGame } = await import('../src/data/gameWrite.js');
export const { readGame, readUserGames } = await import('../src/data/games.js');
export const { assignJoinCode } = await import('../src/data/pins.js');
export const { duplicateItem } = await import('../src/utils/duplicate.js');
export const { dbClean, toLegacyGame, toUnifiedGame } = await import('../src/utils/challenge.js');
export const { normalizeTask } = await import('../src/utils/questRun.js');

export const UID = 'u1';
globalThis.__testUid = UID;

// ---- Made-up games (old shapes) and what the editors send when they save
export const QUIZ = {
  title: 'Old quiz', joinCode: '111111', order: 2, createdAt: 1000, defaultTimeLimit: 20, answerButtonStyle: 'text', questionLayout: 'boxed', manualTimer: true, displayLanguage: 'he',
  closingSlide: { imageURL: 'https://example.test/end.jpg', imageSize: 'full' },
  questions: [
    { text: 'Q1', options: ['a', 'b', 'c', 'd'], correctIndex: 2, timeLimit: 15, imageURL: 'https://example.test/q1.jpg', answerExplanation: 'because', textTranslated: 'T1', optionsTranslated: ['1', '2', '3', '4'] },
    { type: 'slide', imageURL: 'https://example.test/s.jpg', imageSize: 'full' },
    { text: 'Q2', options: ['a', 'b', 'c', 'd'], correctIndex: 0, timeLimit: 25 },
  ],
};
export const QUEST = {
  title: 'Old quest', joinCode: '222222', createdAt: 2000, order: 1,
  groups: [{ id: 'g1', name: 'Red', color: '#f00' }],
  settings: { pacing: 'self', scoring: true },
  tasks: [
    { id: 't1', kind: 'stages', adminTitle: 'Gate', stages: [{ id: 's1', type: 'riddle', text: 'Find', prompt: 'Go', timed: true }, { id: 's2', type: 'photo', text: 'Snap', description: 'Smile' }] },
    { id: 't2', kind: 'question', title: 'Old question', options: ['a', 'b', 'c', 'd'], correctIndex: 3, timed: true },
  ],
};
export const oldTasksQuest = { title: 'Weird quest', createdAt: 3000, settings: { pacing: 'host' }, tasks: [{ id: 'o1', kind: 'question', title: 'q', options: ['a', 'b', 'c', 'd'], correctIndex: 1 }] };
export const BAD_QUIZ = { title: 'Has an unknown field', createdAt: 4000, secretNote: 'x', questions: [{ text: 'Q', options: ['a', 'b', 'c', 'd'], correctIndex: 0, timeLimit: 10 }] };

// What QuizSettingsModal / QuestionsBuilder / QuestSettingsModal / QuestTasksBuilder send (null = remove).
export const quizSettings = (title, createdAt = 5000) => ({ title, createdAt, coverImageURL: null, defaultTimeLimit: 25, answerButtonStyle: 'text', questionLayout: 'boxed', manualTimer: false, displayLanguage: 'he', closingSlide: null });
export const quizQuestions = () => ({ questions: [
  { text: 'N1', options: ['a', 'b', 'c', 'd'], correctIndex: 1, timeLimit: 25, imageURL: null, answerImageURL: null, answerExplanation: null, textTranslated: null, optionsTranslated: null, answerExplanationTranslated: null },
  { type: 'slide', imageURL: 'https://example.test/n.jpg', imageSize: 'contained' },
] });
export const questSettings = (title) => ({ title, createdAt: 6000, coverImageURL: null, settings: { pacing: 'self', scoring: true }, groups: [{ id: 'g1', name: 'A', color: '#111' }] });
export const questTasks = () => ({ tasks: [
  { id: 'a1', kind: 'stages', adminTitle: null, adminImageURL: null, hint: null, placement: null, stages: [
    { id: 'x1', type: 'riddle', text: 'R', imageURL: null, prompt: 'Go', timed: null },
    { id: 'x2', type: 'question', text: 'Q', imageURL: null, options: ['a', 'b', 'c', 'd'], correctIndex: 0, answerImageURL: null, explanation: null, timed: true, questionKind: null },
  ] },
] });

export const fresh = (data = {}) => mem.__load(data);
export const node = (path) => mem.dbValue(path);
// A quest task saved in an older shape is read into stages by every screen (normalizeTask), so quests are compared that way.
export const readable = (g) => (g?.tasks ? { ...g, tasks: g.tasks.map(normalizeTask) } : g);
export const sameGame = (a, b) => assert.deepEqual(dbClean(readable(a)), dbClean(readable(b)));

