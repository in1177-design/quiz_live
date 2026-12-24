// A challenge (אתגר) is the one unit of every game: a quiz is a row of challenges, a quest task
// holds one or more. One editor form edits every challenge (src/components/challenge).
// Spec: product hub, tab 6, "אתגרים: רשימה מלאה (קיים וחזון)".
//
// Saved games still have two shapes: a quiz keeps its questions, a quest keeps task.stages. The editor
// works on the shape below and the adapters here translate to and from each game's saved shape.
// The last section of this file defines the ONE saved shape games are being moved to (schema 2,
// docs/architecture/unified-data-plan.md), the converters old <-> new, and buildRun.
//
// Challenge (editor shape):
//   id, type ('choice' | 'riddle' | 'photo' | 'slide')
//   text, imageURL                       common: text, main image
//   instructions                         common: riddle's line above "הגענו!", photo's guidance
//   time: { mode: 'none'|'limit'|'measure', seconds }
//   explanation, secondaryImageURL       common: shown after the challenge (today: choice only)
//   options, correctIndex, questionKind  choice
//   imageSize                            slide ('contained' | 'full')
//   tr: { text, options, explanation }   second display language (quiz only today)
//   uploading, uploadingSecondary        editor-only flags
import { RIDDLE_PROMPT_DEFAULT, normalizeTask, questRunRecord } from './questRun.js';
import { quizSessionRecord } from './quizSession.js';
import { generateId } from './ids.js';

// Every challenge type: Hebrew + English name, icon (an <Icon> name), what exists today.
export const CHALLENGE_TYPES = {
  choice: { he: 'שאלה אמריקאית', en: 'Multiple choice', icon: 'question', status: 'existing', help: '4 תשובות, אחת נכונה.' },
  riddle: { he: 'חידת מקום', en: 'Place riddle', icon: 'riddle', status: 'existing', help: 'חידה שמובילה למקום. המשתתפים לוחצים "הגענו!" כשהם שם.' },
  photo: { he: 'צילום', en: 'Photo', icon: 'photo', status: 'existing', help: 'המשתתפים מצלמים ומעלים תמונה.' },
  slide: { he: 'שקופית', en: 'Slide', icon: 'slide', status: 'existing', help: 'תמונה בלבד, בלי פעולה.' },
};

// What each game offers in the editor today (only what exists; the rest is vision).
export const GAME_CHALLENGE_SETUP = {
  quiz: { types: ['choice', 'slide'], time: 'limit', translation: true },
  quest: { types: ['riddle', 'photo', 'choice'], time: 'measure', translation: false },
};

// What is still missing, '' when the challenge is complete.
export function challengeProblem(c) {
  if (c.type === 'slide') return c.imageURL ? '' : 'חסרה תמונה';
  if (c.type === 'riddle') return c.text.trim() ? '' : 'חסר טקסט החידה';
  if (c.type === 'photo') return c.text.trim() ? '' : 'חסר טקסט המשימה';
  if (!c.text.trim()) return 'חסר טקסט השאלה';
  if (c.questionKind === 'open') return '';
  if (c.options.filter((o) => o.trim()).length < 2) return 'צריך לפחות 2 תשובות';
  if (!c.options[c.correctIndex]?.trim()) return 'לא סומנה תשובה נכונה';
  return '';
}

const four = (a) => [0, 1, 2, 3].map((i) => a?.[i] || '');

// ---- Quiz: a question { text, options, ..., answerExplanation, answerImageURL, timeLimit, *Translated } or a slide.
export function fromQuizItem(q) {
  if (q.type === 'slide') {
    return { id: q.id, type: 'slide', text: '', imageURL: q.imageURL || '', imageSize: q.imageSize === 'full' ? 'full' : 'contained', uploading: !!q.uploading, time: { mode: 'none' } };
  }
  return {
    id: q.id, type: 'choice', text: q.text || '', imageURL: q.imageURL || '', instructions: '',
    time: { mode: 'limit', seconds: q.timeLimit || 25 },
    explanation: q.answerExplanation || '', secondaryImageURL: q.answerImageURL || '',
    options: four(q.options), correctIndex: q.correctIndex ?? 0, questionKind: 'choice',
    tr: { text: q.textTranslated || '', options: four(q.optionsTranslated), explanation: q.answerExplanationTranslated || '' },
    uploading: !!q.uploading, uploadingSecondary: !!q.uploadingAnswer,
  };
}

export function toQuizItem(c, q) {
  if (c.type === 'slide') return { ...q, imageURL: c.imageURL, imageSize: c.imageSize, uploading: !!c.uploading };
  return {
    ...q, text: c.text, imageURL: c.imageURL, timeLimit: c.time.seconds,
    answerExplanation: c.explanation, answerImageURL: c.secondaryImageURL,
    options: c.options, correctIndex: c.correctIndex,
    textTranslated: c.tr.text, optionsTranslated: c.tr.options, answerExplanationTranslated: c.tr.explanation,
    uploading: !!c.uploading, uploadingAnswer: !!c.uploadingSecondary,
  };
}

// ---- Quest: a task stage { type: 'riddle'|'photo'|'question', text, imageURL, timed, prompt | description | options... }.
export function fromQuestStage(s) {
  const base = { id: s.id, text: s.text || '', imageURL: s.imageURL || '', time: { mode: s.timed ? 'measure' : 'none' }, uploading: !!s.uploading };
  if (s.type === 'riddle') return { ...base, type: 'riddle', instructions: typeof s.prompt === 'string' ? s.prompt : RIDDLE_PROMPT_DEFAULT };
  if (s.type === 'photo') return { ...base, type: 'photo', instructions: s.description || '' };
  return {
    ...base, type: 'choice', instructions: '',
    explanation: s.explanation || '', secondaryImageURL: s.answerImageURL || '', uploadingSecondary: !!s.uploadingAnswer,
    options: s.options || ['', '', '', ''], correctIndex: s.correctIndex ?? 0, questionKind: s.questionKind === 'open' ? 'open' : 'choice',
  };
}

export function toQuestStage(c, s) {
  const base = { ...s, text: c.text, imageURL: c.imageURL, timed: c.time.mode === 'measure', uploading: !!c.uploading };
  if (c.type === 'riddle') return { ...base, prompt: c.instructions };
  if (c.type === 'photo') return { ...base, description: c.instructions };
  return {
    ...base, explanation: c.explanation, answerImageURL: c.secondaryImageURL, uploadingAnswer: !!c.uploadingSecondary,
    options: c.options, correctIndex: c.correctIndex,
  };
}

// =============================================================================================
// The unified game (schema 2): games/{ownerUid}/{gameId}. A quiz and a quest have the same shape:
//   { kind: 'quiz'|'quest', schema: 2, title, coverImageURL, joinCode, order, createdAt,
//     pacing: 'host'|'self', settings: {...}, groups (quest only), tasks: [task] }
//   task: { id, adminTitle, adminImageURL, hint, placement, challenges: [challenge] }
// A quiz question or slide is a task with one challenge; a quest task keeps its stages as challenges.
// Challenge: the editor shape above, minus the editor-only flags and `tr` (a quiz keeps its saved
// translation under the old field names: textTranslated, optionsTranslated, answerExplanationTranslated).
// Converters keep a field only when the source has it, so old -> new -> old gives back the source.
// A field with no place in the new shape stops the conversion (it is never dropped silently).
// =============================================================================================
export const GAME_SCHEMA = 2;

const GAME_TOP = ['title', 'coverImageURL', 'joinCode', 'order', 'createdAt'];
// largeFonts is not read anywhere in the code, but one saved quiz has it, so it is kept as a setting.
const QUIZ_SETTINGS = ['defaultTimeLimit', 'answerButtonStyle', 'questionLayout', 'manualTimer', 'displayLanguage', 'closingSlide', 'largeFonts'];
const QUIZ_QUESTION = ['text', 'options', 'correctIndex', 'timeLimit', 'imageURL', 'answerImageURL', 'answerExplanation', 'textTranslated', 'optionsTranslated', 'answerExplanationTranslated'];
const QUIZ_SLIDE = ['type', 'imageURL', 'imageSize'];
const QUEST_FIELDS = ['groups', 'settings', 'tasks'];
const TASK_FIELDS = ['id', 'kind', 'adminTitle', 'adminImageURL', 'hint', 'placement', 'stages'];
const TASK_COPIED = ['id', 'adminTitle', 'adminImageURL', 'hint', 'placement'];
const STAGE_FIELDS = ['id', 'type', 'text', 'imageURL', 'timed', 'imageHidden', 'prompt', 'description', 'options', 'correctIndex', 'answerImageURL', 'explanation', 'questionKind'];

const pick = (src, keys) => Object.fromEntries(keys.filter((k) => src?.[k] !== undefined).map((k) => [k, src[k]]));
// Copies src[from] to out[to] when present (renames a field on the way).
const carry = (out, src, pairs) => pairs.forEach(([from, to]) => { if (src[from] !== undefined) out[to] = src[from]; });

function assertKnown(obj, known, where) {
  const extra = Object.keys(obj || {}).filter((k) => !known.includes(k));
  if (extra.length) throw new Error(`unknown field in ${where}: ${extra.join(', ')}`);
}

// ---- Quiz question <-> challenge
const QUIZ_PAIRS = [['text', 'text'], ['imageURL', 'imageURL'], ['options', 'options'], ['correctIndex', 'correctIndex'],
  ['answerExplanation', 'explanation'], ['answerImageURL', 'secondaryImageURL'], ['textTranslated', 'textTranslated'],
  ['optionsTranslated', 'optionsTranslated'], ['answerExplanationTranslated', 'answerExplanationTranslated']];

function quizItemToChallenge(q, id) {
  if (q.type === 'slide') {
    assertKnown(q, QUIZ_SLIDE, 'quiz slide');
    return { id, type: 'slide', ...pick(q, ['imageURL', 'imageSize']) };
  }
  assertKnown(q, QUIZ_QUESTION, 'quiz question');
  const c = { id, type: 'choice', questionKind: 'choice' };
  carry(c, q, QUIZ_PAIRS);
  if (q.timeLimit !== undefined) c.time = { mode: 'limit', seconds: q.timeLimit };
  return c;
}

function challengeToQuizItem(c) {
  if (c.type === 'slide') return { type: 'slide', ...pick(c, ['imageURL', 'imageSize']) };
  const q = {};
  carry(q, c, QUIZ_PAIRS.map(([from, to]) => [to, from]));
  if (c.time?.mode === 'limit' && c.time.seconds !== undefined) q.timeLimit = c.time.seconds;
  return q;
}

// ---- Quest stage <-> challenge
const STAGE_PAIRS = [['text', 'text'], ['imageURL', 'imageURL'], ['imageHidden', 'imageHidden'], ['options', 'options'],
  ['correctIndex', 'correctIndex'], ['answerImageURL', 'secondaryImageURL'], ['explanation', 'explanation'], ['questionKind', 'questionKind']];

function stageToChallenge(s) {
  assertKnown(s, STAGE_FIELDS, 'quest stage');
  const c = { id: s.id, type: s.type === 'question' ? 'choice' : s.type };
  carry(c, s, [...STAGE_PAIRS, ['prompt', 'instructions'], ['description', 'instructions']]);
  if (s.timed !== undefined) c.time = { mode: s.timed ? 'measure' : 'none' };
  return c;
}

function challengeToStage(c) {
  const s = { id: c.id, type: c.type === 'choice' ? 'question' : c.type };
  carry(s, c, STAGE_PAIRS.map(([from, to]) => [to, from]));
  if (c.instructions !== undefined) s[c.type === 'photo' ? 'description' : 'prompt'] = c.instructions;
  if (c.time?.mode) s.timed = c.time.mode === 'measure';
  return s;
}

// ---- Whole game
// A quest task saved in an older shape (no stages) is first read the way every screen reads it.
const hasStages = (t) => Array.isArray(t.stages) && t.stages.length > 0;
const readTask = (t) => (hasStages(t) ? t : normalizeTask(t));

function questTaskToUnified(t) {
  const task = readTask(t);
  assertKnown(task, TASK_FIELDS, 'quest task');
  return { ...pick(task, TASK_COPIED), challenges: task.stages.map(stageToChallenge) };
}

const questTaskToLegacy = (t) => ({ ...pick(t, TASK_COPIED), kind: 'stages', stages: t.challenges.map(challengeToStage) });

// A saved game (old shape, as read from the database) -> the unified shape. newId makes the ids of
// quiz questions, which were never saved (a test passes its own to get stable ids).
export function toUnifiedGame(kind, game, { newId = generateId } = {}) {
  if (kind === 'quest') {
    assertKnown(game, [...GAME_TOP, ...QUEST_FIELDS], 'quest');
    const { pacing = 'self', ...settings } = game.settings || {};
    return {
      kind, schema: GAME_SCHEMA, ...pick(game, GAME_TOP), ...pick(game, ['groups']), pacing,
      ...(game.settings ? { settings } : {}), tasks: (game.tasks || []).map(questTaskToUnified),
    };
  }
  assertKnown(game, [...GAME_TOP, ...QUIZ_SETTINGS, 'questions'], 'quiz');
  return {
    kind: 'quiz', schema: GAME_SCHEMA, ...pick(game, GAME_TOP), pacing: 'host', settings: pick(game, QUIZ_SETTINGS),
    tasks: (game.questions || []).map((q) => ({ id: newId(), challenges: [quizItemToChallenge(q, newId())] })),
  };
}

// The unified shape -> the old shape every screen still reads (no id, no kind).
export function toLegacyGame(game) {
  if (game.kind === 'quest') {
    return {
      ...pick(game, GAME_TOP), ...pick(game, ['groups']),
      settings: { ...(game.settings || {}), pacing: game.pacing || 'self' }, tasks: (game.tasks || []).map(questTaskToLegacy),
    };
  }
  const questions = (game.tasks || []).flatMap((t) => t.challenges.map(challengeToQuizItem));
  return { ...pick(game, GAME_TOP), ...pick(game.settings, QUIZ_SETTINGS), ...(questions.length ? { questions } : {}) };
}

// What the database keeps: no null / undefined, no empty list or object (so we compare like with like).
export function dbClean(v) {
  if (Array.isArray(v)) {
    const out = v.map(dbClean);
    return out.some((x) => x !== undefined) ? out : undefined;
  }
  if (v && typeof v === 'object') {
    const out = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dbClean(x)]).filter(([, x]) => x !== undefined));
    return Object.keys(out).length ? out : undefined;
  }
  return v === null ? undefined : v;
}

function leaves(v, path = '', out = {}) {
  if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => leaves(x, `${path}/${k}`, out));
  else out[path] = v;
  return out;
}

// "Nothing was lost": every value of the source must be in the copy at the same place.
// lost = source values missing or different in the copy; added = values the copy has that the source
// did not (defaults filled in, e.g. an old task read into stages). Both are lists of paths.
export function compareGames(source, copy) {
  const a = leaves(dbClean(source));
  const b = leaves(dbClean(copy));
  return {
    lost: Object.keys(a).filter((k) => !(k in b) || b[k] !== a[k]),
    added: Object.keys(b).filter((k) => !(k in a)),
  };
}

// Old -> new -> old for one game. Never throws: a problem (an unknown field...) comes back as `error`.
export function roundTrip(kind, game, opts) {
  try {
    const unified = toUnifiedGame(kind, game, opts);
    const source = kind === 'quest' ? { ...game, tasks: (game.tasks || []).map(readTask) } : game;
    return { unified, ...compareGames(source, toLegacyGame(unified)) };
  } catch (err) {
    return { error: err.message, lost: [], added: [] };
  }
}

// ---- The live record
// The ONE builder of the record a game starts from (sessions/{code}, questRuns/{code}, or an event
// slot's run). `game` is a stored game in either shape; `kind` and `id` say which game it is.
// The record has the same shape the game screens have always read.
export function buildRun(game, kind = game.kind, id = game.id) {
  const old = game.schema === GAME_SCHEMA ? toLegacyGame(game) : game;
  return kind === 'quest' ? questRunRecord({ ...old, id }) : quizSessionRecord(old, id);
}
