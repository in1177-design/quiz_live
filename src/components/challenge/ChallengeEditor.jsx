import { useRef } from 'react';
import { Icon, Input, TextArea, ChoiceList, Menu, MoveButtons, Toggle, Switch, Badge, Button } from '../../ui';
import ImageUploadField from '../ImageUploadField.jsx';
import { compressImage } from '../../utils/compressImage.js';
import { DISPLAY_LANGUAGES } from '../../utils/languages.js';
import { CHALLENGE_TYPES, challengeProblem } from '../../utils/challenge.js';
import './ChallengeEditor.css';

// The ONE editor of a challenge (אתגר), used by every game (quiz and quest).
//   common part: text, main image, time, explanation + secondary image, translation
//   per-type part: choice = answers, riddle/photo = instructions, slide = image size
// Data comes in and goes out in the editor shape of utils/challenge.js; each game's adapter
// translates it to what it stores. Live reference: /#/style, tab "רכיבים".

// The folding card around a challenge (also used for other editor blocks, e.g. a task's ending).
export function ChallengeCard({ n, icon, title, subtitle, warning, summary, open, onToggle, tools, children, foldable = true }) {
  const toggle = foldable ? onToggle : undefined;
  return (
    <section className="ch-card">
      {icon && <span className="ch-card__badge" aria-hidden><Icon name={icon} size={14} color="var(--color-primary)" /></span>}
      <div
        className={`ch-card__bar${foldable ? '' : ' ch-card__bar--static'}`}
        onClick={toggle}
        role={foldable ? 'button' : undefined}
        tabIndex={foldable ? 0 : undefined}
        aria-expanded={foldable ? open : undefined}
        onKeyDown={foldable ? (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); toggle(); } } : undefined}
      >
        <div className="ch-card__titles">
          {n != null && <span className="ch-card__n">אתגר {n}:</span>}
          <span className="ch-card__type">{title}</span>
          {warning
            ? <Badge tone="warning"><Icon name="warn" size={12} /> {warning}</Badge>
            : subtitle && <span className="ch-card__sub">{subtitle}</span>}
        </div>
        {tools && <div className="ch-tools">{tools}</div>}
      </div>
      {!open && summary && <div className="ch-card__summary" onClick={toggle}>{summary}</div>}
      {open && <div className="ch-card__body">{children}</div>}
    </section>
  );
}

// The challenge types to choose from.
export function ChallengeTypePicker({ types, onPick, compact }) {
  return (
    <div className="ch-pick-grid" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${compact ? 160 : 220}px, 1fr))` }}>
      {types.map((type) => {
        const t = CHALLENGE_TYPES[type];
        return (
          <button key={type} type="button" className="ui-btn ui-btn--secondary ch-pick" onClick={() => onPick(type)}>
            <span className="ch-pick__title"><Icon name={t.icon} size={compact ? 18 : 22} color="var(--color-primary)" /> {t.he}</span>
            <span className="ch-hint">{t.help}</span>
          </button>
        );
      })}
    </div>
  );
}

const INSTRUCTIONS_LABEL = {
  riddle: 'הנחיות: השורה מעל הכפתור "הגענו!" (ריק = בלי שורה)',
  photo: 'הנחיות למשתתפים (לא חובה)',
};
const TEXT_LABEL = { choice: 'נוסח השאלה', riddle: 'נוסח החידה', photo: 'המשימה' };
const timedNote = 'מודד לכל קבוצה כמה זמן עבר מהרגע שהאתגר הופיע עד שסיימו אותו.';

// The fields of one challenge. setup = { time: 'limit' | 'measure', lang } (what the game offers).
// upload(blob, slot) -> url, slot = 'main' | 'secondary'.
export function ChallengeFields({ c, onChange, upload, setup = {}, idPrefix = 'ch' }) {
  const latest = useRef(c);
  latest.current = c;
  const set = (patch) => onChange({ ...latest.current, ...patch });
  const lang = setup.lang ? DISPLAY_LANGUAGES[setup.lang] : null;
  const tr = c.tr || { text: '', options: ['', '', '', ''], explanation: '' };
  const setTr = (patch) => set({ tr: { ...tr, ...patch } });

  async function handleUpload(e, slot) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const flag = slot === 'main' ? 'uploading' : 'uploadingSecondary';
    const key = slot === 'main' ? 'imageURL' : 'secondaryImageURL';
    set({ [flag]: true });
    try {
      const blob = await compressImage(file, { maxDim: c.type === 'slide' ? 1600 : 1400, quality: 0.85 });
      const url = await upload(blob, slot);
      set({ [key]: url, [flag]: false });
    } catch (err) {
      console.error(err);
      alert('העלאת התמונה נכשלה');
      set({ [flag]: false });
    }
  }

  // ---- Slide: the image is all of it.
  if (c.type === 'slide') {
    return (
      <>
        <div className="ch-image ch-image--wide">
          <ImageUploadField id={`${idPrefix}-img-${c.id}`} imageURL={c.imageURL} uploading={!!c.uploading} onUpload={(e) => handleUpload(e, 'main')} height={200} radius={8} />
          <span className="ch-hint">{c.uploading ? 'מעלה...' : 'תמונת השקופית'}</span>
        </div>
        <Toggle label="גודל התמונה" value={c.imageSize === 'full' ? 'full' : 'contained'} options={[['contained', 'כמו בשאלה'], ['full', 'מסך מלא']]} onChange={(v) => set({ imageSize: v })} />
      </>
    );
  }

  // ---- Common part: text + main image.
  const common = (
    <div className="ch-media">
      <div className="ch-image">
        <ImageUploadField id={`${idPrefix}-img-${c.id}`} imageURL={c.imageURL} uploading={!!c.uploading} onUpload={(e) => handleUpload(e, 'main')} height={120} radius={8} />
        <span className="ch-hint">{c.uploading ? 'מעלה...' : 'תמונה ראשית (לא חובה)'}</span>
      </div>
      <div className="ch-grow">
        <TextArea label={TEXT_LABEL[c.type]} rows={3} value={c.text} onChange={(e) => set({ text: e.target.value })} />
        {lang && <TextArea className="ch-tr" rows={2} placeholder={lang.questionPlaceholder} value={tr.text} onChange={(e) => setTr({ text: e.target.value })} />}
      </div>
    </div>
  );

  // ---- Per-type part.
  let typePart = null;
  if (c.type === 'riddle' || c.type === 'photo') {
    typePart = <Input label={INSTRUCTIONS_LABEL[c.type]} value={c.instructions} onChange={(e) => set({ instructions: e.target.value })} />;
  } else if (c.questionKind === 'open') {
    typePart = <div className="ch-hint">שאלה פתוחה ישנה: המשתתפים מקלידים תשובה חופשית.</div>;
  } else {
    typePart = (
      <div className="ch-section">
        <div>
          <div className="ch-subhead">אפשרויות תשובה</div>
          <div className="ch-hint">סמנו את התשובה הנכונה בעיגול שליד האפשרות.</div>
        </div>
        <ChoiceList
          options={c.options}
          correctIndex={c.correctIndex}
          onChange={(i, v) => set({ options: c.options.map((o, j) => (j === i ? v : o)) })}
          onCorrect={(i) => set({ correctIndex: i })}
        />
        {lang && (
          <div className="ch-tr-list">
            {c.options.map((_, i) => (
              <input key={i} className="ui-input ch-tr" placeholder={lang.answerPlaceholder(i)} value={tr.options[i] || ''}
                onChange={(e) => setTr({ options: tr.options.map((o, j) => (j === i ? e.target.value : o)) })} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---- Common part: time.
  let time = null;
  if (setup.time === 'limit') {
    time = (
      <div className="ch-row">
        <span className="ch-subhead"><Icon name="timer" size={16} /> מגבלת זמן</span>
        <Input className="ch-seconds" type="number" min={5} max={120} aria-label="שניות" value={c.time.seconds}
          onChange={(e) => set({ time: { ...c.time, seconds: Number(e.target.value) || 25 } })} />
        <span className="ch-hint">שניות</span>
      </div>
    );
  } else if (setup.time === 'measure') {
    time = (
      <div className="ch-row" title={timedNote}>
        <Switch label="מדידת זמן" checked={c.time.mode === 'measure'} onChange={(on) => set({ time: { mode: on ? 'measure' : 'none' } })} />
        <span className="ch-hint">{timedNote}</span>
      </div>
    );
  }

  // ---- Common part: explanation after the challenge + secondary image (today: choice only).
  const explanation = c.type === 'choice' && (
    <div className="ch-section">
      <div className="ch-subhead">הסבר בסוף (לא חובה)</div>
      <div className="ch-media">
        <div className="ch-image">
          <ImageUploadField id={`${idPrefix}-img2-${c.id}`} imageURL={c.secondaryImageURL} uploading={!!c.uploadingSecondary} onUpload={(e) => handleUpload(e, 'secondary')} height={100} radius={8} />
          <span className="ch-hint">{c.uploadingSecondary ? 'מעלה...' : 'תמונה משנית'}</span>
        </div>
        <div className="ch-grow">
          <TextArea aria-label="הסבר בסוף" rows={2} placeholder="הסבר או עובדה שמוצגים אחרי התשובה" value={c.explanation} onChange={(e) => set({ explanation: e.target.value })} />
          {lang && <TextArea className="ch-tr" rows={2} placeholder={lang.explanationPlaceholder} value={tr.explanation} onChange={(e) => setTr({ explanation: e.target.value })} />}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {common}
      <div className="ch-divider" />
      {typePart}
      {time && <><div className="ch-divider" />{time}</>}
      {explanation && <><div className="ch-divider" />{explanation}</>}
    </>
  );
}

// A whole challenge: card (number, type, warning, move, menu) + fields + optional actions.
export function ChallengeEditor({
  challenge: c, onChange, upload, setup, n, count = 1, open = true, onToggle, foldable = true,
  onMove, onDelete, actions, idPrefix,
}) {
  const type = CHALLENGE_TYPES[c.type];
  const problem = challengeProblem(c);
  const set = (patch) => onChange({ ...c, ...patch });
  const menuItems = [
    c.imageURL && c.type !== 'slide' && { label: 'הסרת התמונה הראשית', icon: 'image', onClick: () => set({ imageURL: '' }) },
    c.secondaryImageURL && { label: 'הסרת התמונה המשנית', icon: 'image', onClick: () => set({ secondaryImageURL: '' }) },
    onDelete && { separator: true },
    onDelete && { label: 'מחיקת האתגר', icon: 'trash', danger: true, onClick: onDelete },
  ].filter(Boolean);
  if (menuItems[0]?.separator) menuItems.shift();

  const tools = (onMove || menuItems.length > 0) && (
    <>
      {onMove && <MoveButtons onUp={() => onMove(-1)} onDown={() => onMove(1)} upDisabled={n === 1} downDisabled={n === count} upLabel="הזזת האתגר למעלה" downLabel="הזזת האתגר למטה" />}
      {menuItems.length > 0 && <Menu label="פעולות לאתגר" items={menuItems} />}
    </>
  );

  return (
    <ChallengeCard
      n={n} icon={type.icon} title={type.he} subtitle={type.help} warning={problem}
      summary={c.text?.trim()} open={open} onToggle={onToggle} foldable={foldable} tools={tools}
    >
      <ChallengeFields c={c} onChange={onChange} upload={upload} setup={setup} idPrefix={idPrefix} />
      {actions && <div className="ch-actions">{actions}</div>}
    </ChallengeCard>
  );
}

// Save / cancel buttons under a challenge being edited (quiz).
export function ChallengeActions({ onSave, onCancel, saveDisabled }) {
  return (
    <>
      {onCancel && <Button variant="secondary" onClick={onCancel}>ביטול</Button>}
      <Button icon="check" disabled={saveDisabled} onClick={onSave}>שמירה</Button>
    </>
  );
}
