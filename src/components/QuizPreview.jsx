import { useState } from 'react';
import { QuestionCard, FullBackgroundQuestionCard } from './QuestionDisplay.jsx';
import QuizChallengeEditor from './challenge/QuizChallengeEditor.jsx';
import { Icon, IconButton, PreviewFrame, PhoneFrame } from '../ui';

// The quiz preview while building it, in the shared preview window (PreviewFrame): the big screen
// (as on the projector, with the answer reveal and quick editing) or the player's phone.
// The phone view is still a drawing of the player screen; it becomes the real one when the quiz
// and quest player screens are unified.

const SHAPES = ['▲', '◆', '●', '■'];

function SlidePreview({ item, coverImageURL }) {
  const src = item.imageURL || coverImageURL;
  return (
    <div style={{
      position: 'relative', width: '100%', maxWidth: 1240, aspectRatio: '1240 / 800', borderRadius: 'var(--radius-lg)',
      border: '1.5px solid var(--color-border)', overflow: 'hidden', background: 'var(--color-surface-strong)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {src ? <img src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="image" size={64} />}
    </div>
  );
}

// Mimics the player's phone screen for a question/slide: always in Hebrew, regardless of the
// quiz's display language (players' phones never show the translated text). The answer grid's
// left/right arrangement does mirror for an LTR display language, to match the presenter screen.
function PhoneQuestionView({ q, answerButtonStyle, coverImageURL, ltr }) {
  const shapeStyle = answerButtonStyle === 'shape';
  const img = q.imageURL || coverImageURL;
  return (
    <div className="pop-in" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ fontWeight: 'var(--fw-bold)', fontSize: 'var(--fs-xl)', textAlign: 'center' }}>{q.text || '(אין טקסט שאלה)'}</div>
      {img && <img src={img} alt="" style={{ width: '100%', borderRadius: 'var(--radius-md)', display: 'block', maxHeight: 220, objectFit: 'cover' }} />}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', width: '100%', direction: ltr ? 'ltr' : 'rtl' }}>
        {q.options.map((opt, i) => {
          if (shapeStyle) {
            return (
              <div key={i} style={{ aspectRatio: '1', borderRadius: 'var(--radius-md)', background: `var(--opt-${i})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, color: 'var(--on-answer)' }}>
                {SHAPES[i]}
              </div>
            );
          }
          const badgeOnRight = i % 2 === 0;
          const badge = (
            <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'color-mix(in srgb, var(--on-answer) 18%, transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--fs-xs)', fontWeight: 'var(--fw-bold)', flexShrink: 0, color: 'var(--on-answer)' }}>
              {i + 1}
            </div>
          );
          const text = <div style={{ flex: 1, minWidth: 0, textAlign: 'right', fontSize: 'var(--fs-md)', fontWeight: 'var(--fw-bold)', color: 'var(--on-answer)' }}>{opt || `תשובה ${i + 1}`}</div>;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', borderRadius: 'var(--radius-md)', background: `var(--opt-${i})`, minHeight: 72, padding: 'var(--space-3)' }}>
              {badgeOnRight ? <>{badge}{text}</> : <>{text}{badge}</>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PhoneSlideView({ item, coverImageURL }) {
  const src = item.imageURL || coverImageURL;
  if (item.imageSize === 'full') {
    return src
      ? <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      : <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="image" size={48} /></div>;
  }
  return (
    <div className="pop-in" style={{ padding: 'var(--space-5)' }}>
      <div style={{ width: '100%', aspectRatio: '1240 / 800', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'var(--color-surface-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {src ? <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="image" size={40} />}
      </div>
    </div>
  );
}

// view: 'big' | 'phone' to open in. onSaveQuestion: enables editing a question from the big view.
export default function QuizPreview({ questions, startIndex = 0, view: startView = 'big', onClose, quizId, onSaveQuestion,
  coverImageURL, questionLayout, manualTimer, displayLanguage, answerButtonStyle }) {
  const [index, setIndex] = useState(startIndex);
  const [view, setView] = useState(startView);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState(null);
  const q = questions[index];
  if (!q) return null;

  const isSlide = q.type === 'slide';
  const hasImage = !!(q.imageURL || q.answerImageURL || coverImageURL);
  const fullBackground = !isSlide && questionLayout === 'full' && hasImage;
  const translationLang = displayLanguage && displayLanguage !== 'he' ? displayLanguage : null;
  const ltr = !!translationLang;
  const displayQ = ltr && !isSlide
    ? {
        ...q,
        text: q.textTranslated || q.text,
        options: q.options.map((o, i) => q.optionsTranslated?.[i] || o),
        answerExplanation: q.answerExplanationTranslated || q.answerExplanation,
        // Kept alongside the translated explanation so the reveal can show both side by side.
        answerExplanationHe: q.answerExplanationTranslated ? q.answerExplanation : null,
      }
    : q;

  function go(delta) {
    setRevealed(false);
    setDraft(null);
    setIndex((i) => Math.max(0, Math.min(questions.length - 1, i + delta)));
  }
  function finishEdit() {
    onSaveQuestion?.(index, draft);
    setDraft(null);
  }

  const big = view === 'big';
  const actions = big && !isSlide && (
    <>
      {onSaveQuestion && <IconButton icon="edit" label="עריכת שאלה" variant="secondary" onClick={() => setDraft({ ...q, id: q.id || `${quizId || 'q'}-${index}`, uploading: false, uploadingAnswer: false })} />}
      <IconButton icon={revealed ? 'eyeOff' : 'eye'} label={revealed ? 'הצגת מסך השאלה' : 'הצגת מסך התשובה'} variant={revealed ? 'primary' : 'secondary'} onClick={() => setRevealed((r) => !r)} />
    </>
  );

  return (
    <PreviewFrame
      position={`${isSlide ? 'שקופית' : 'שאלה'} ${index + 1} מתוך ${questions.length}`}
      view={view} onViewChange={setView} actions={actions} onClose={onClose}
      onPrev={() => go(-1)} onNext={() => go(1)} canPrev={index > 0} canNext={index < questions.length - 1}
      keys={!draft}
      note={big ? null : 'בטלפון השאלה תמיד בעברית, גם כשלחידון יש שפת תצוגה נוספת במסך המנחה.'}
    >
      {big ? (
        <div style={{ width: '100%', maxWidth: 1380, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {isSlide && <SlidePreview item={q} coverImageURL={coverImageURL} />}
          {!isSlide && fullBackground && <FullBackgroundQuestionCard key={index} q={displayQ} revealed={revealed} secondsLeft={q.timeLimit} voters={[]} coverImageURL={coverImageURL} manualTimer={manualTimer} ltr={ltr} />}
          {!isSlide && !fullBackground && <QuestionCard key={index} q={displayQ} revealed={revealed} secondsLeft={q.timeLimit} voters={[]} coverImageURL={coverImageURL} manualTimer={manualTimer} ltr={ltr} />}
        </div>
      ) : (
        <PhoneFrame>
          {isSlide
            ? <PhoneSlideView key={index} item={q} coverImageURL={coverImageURL} />
            : <PhoneQuestionView key={index} q={q} answerButtonStyle={answerButtonStyle} coverImageURL={coverImageURL} ltr={ltr} />}
        </PhoneFrame>
      )}

      {draft && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'var(--color-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-5)', overflowY: 'auto' }}>
          <div style={{ width: '100%', maxWidth: 1000 }}>
            <QuizChallengeEditor q={draft} quizId={quizId} onChange={setDraft} onSave={finishEdit} onCancel={() => setDraft(null)} translationLang={translationLang} />
          </div>
        </div>
      )}
    </PreviewFrame>
  );
}
