// A challenge (אתגר) is the one unit of every game: a quiz is a row of challenges, a quest task
// holds one or more. One editor form edits every challenge (src/components/challenge).
// Spec: product hub, tab 6, "אתגרים: רשימה מלאה (קיים וחזון)".
//
// Stored data is NOT migrated: a quiz keeps its questions, a quest keeps task.stages. The editor
// works on the shape below and the adapters here translate to and from each game's stored shape.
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
import { RIDDLE_PROMPT_DEFAULT } from './questRun.js';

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
