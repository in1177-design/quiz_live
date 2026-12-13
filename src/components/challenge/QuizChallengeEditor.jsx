import { ChallengeEditor, ChallengeActions } from './ChallengeEditor.jsx';
import { fromQuizItem, toQuizItem, GAME_CHALLENGE_SETUP } from '../../utils/challenge.js';
import { uploadImage, questionImagePath } from '../../data/index.js';

// A quiz question or slide in the one challenge editor. The quiz keeps storing its own shape
// (text, options, answerExplanation, answerImageURL, timeLimit, ...); this only adapts it.
export default function QuizChallengeEditor({ q, quizId, onChange, onSave, onCancel, index = 0, total = 1, onMoveUp, onMoveDown, onDelete, translationLang }) {
  const c = fromQuizItem(q);
  const upload = (blob, slot) => uploadImage(questionImagePath(quizId, slot === 'main' ? q.id : `${q.id}-answer`), blob);
  const busy = c.uploading || c.uploadingSecondary;
  const onMove = onMoveUp || onMoveDown ? (d) => (d < 0 ? onMoveUp?.() : onMoveDown?.()) : undefined;
  return (
    <div className="theme-admin" style={{ width: '100%' }}>
      <ChallengeEditor
        challenge={c}
        onChange={(next) => onChange(toQuizItem(next, q))}
        upload={upload}
        setup={{ time: c.type === 'slide' ? null : GAME_CHALLENGE_SETUP.quiz.time, lang: translationLang && translationLang !== 'he' ? translationLang : null }}
        n={index + 1} count={total} foldable={false} onMove={onMove} onDelete={onDelete}
        idPrefix="quiz"
        actions={<ChallengeActions onSave={onSave} onCancel={onCancel} saveDisabled={busy || (c.type === 'slide' && !c.imageURL)} />}
      />
    </div>
  );
}
