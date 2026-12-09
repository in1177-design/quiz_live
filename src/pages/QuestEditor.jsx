import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref as sRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import ImageUploadField from '../components/ImageUploadField.jsx';
import { compressImage } from '../utils/compressImage.js';
import { ref, update, remove, get, onValue } from 'firebase/database';
import { db, storage } from '../firebase.js';
import { generateId } from '../utils/ids.js';
import { CloseIcon, PlusIcon, TrashIcon, ChevronUpCircleIcon, ChevronDownCircleIcon, ImageIcon, EditIcon, SettingsIcon, PlayIcon, EyeIcon } from '../components/icons.jsx';
import JoinLinkPanel from '../components/JoinLinkPanel.jsx';
import QuestPreviewModal, { TaskLivePreview } from '../components/QuestPreviewModal.jsx';
import { Button, IconButton, Input, TextArea, Badge, Menu, MoveButtons, ChoiceList } from '../ui';
import './QuestEditor.css';
import { QUEST_DEFAULT_SETTINGS, generateUniqueQuestPin, launchQuestRun, deleteRunPhotos, questJoinUrl, normalizeTask, questionStages, photoStages, STAGE_TYPES, RIDDLE_PROMPT_DEFAULT, taskTitle, taskAdminTitle, taskTimed, TASK_ORDER_MODES, TASK_PLACEMENTS, taskPlacement, buildRoutes, QUEST_DEFAULT_POINTS } from '../utils/questRun.js';
import { Icon, StageChain } from '../components/QuestIcons.jsx';
import DuplicateButton from '../components/DuplicateButton.jsx';

// "פעילות משימות וצילום" (quest): teams get tasks — answer a question or upload a photo.
// Stored separately from quizzes, at quests/{questId}, so the quiz flow is untouched.

const GROUP_COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

// groupAssignment: 'pick' (players choose) | 'auto' (system assigns)
// pacing: 'self' (each team at its own pace) | 'host' (host advances everyone)
// scoring: boolean · galleryReveal: 'live' | 'end' · showScore: boolean · points: see QUEST_DEFAULT_POINTS
const DEFAULT_QUEST_SETTINGS = QUEST_DEFAULT_SETTINGS;

const emptyGroup = (i) => ({ id: generateId(), name: `קבוצה ${i + 1}`, color: GROUP_COLORS[i % GROUP_COLORS.length] });

function toggleBtnStyle(active) {
  return {
    border: 'none', padding: '7px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
    background: active ? 'var(--accent)' : 'var(--surface-strong)',
    color: active ? 'white' : 'var(--text-dim)',
  };
}

// The point values of a game with scoring (settings.points).
const POINT_FIELDS = [
  ['correct', 'תשובה נכונה', 'נק׳'],
  ['speedMax', 'בונוס מהירות עד', 'נק׳'],
  ['speedSec', 'הבונוס יורד ל-0 אחרי', 'שניות'],
  ['photo', 'העלאת תמונה', 'נק׳'],
  ['vote', 'כל קול לתמונה', 'נק׳'],
  ['retryPenalty', 'הזדמנות שנייה עולה', 'נק׳'],
];
function PointsFields({ points, onChange }) {
  const p = { ...QUEST_DEFAULT_POINTS, ...(points || {}) };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingInlineStart: 16, borderInlineStart: '2px solid var(--border)' }}>
      {POINT_FIELDS.map(([key, label, unit]) => (
        <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
          <span className="dim" style={{ fontWeight: 600, minWidth: 150 }}>{label}</span>
          <input
            className="input"
            type="number"
            min="0"
            value={p[key]}
            onChange={(e) => onChange({ ...p, [key]: Math.max(0, Number(e.target.value) || 0) })}
            style={{ width: 90, textAlign: 'center' }}
          />
          <span className="dim">{unit}</span>
        </label>
      ))}
      <div className="dim" style={{ fontSize: 13 }}>בונוס המהירות רק בשאלות עם מדידת זמן, ורק על תשובה נכונה. בשאלה פתוחה המנחה מסמן נכון או לא נכון.</div>
    </div>
  );
}

function Toggle({ label, value, options, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <span className="dim" style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
      <div style={{ display: 'flex', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}>
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" onClick={() => onChange(v)} style={toggleBtnStyle(value === v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

// Small preview of the task order: groups (rows) × steps (columns), each cell the task's number in
// the editor. Balanced random is a sample; the real order is drawn when the host starts the run.
function RoutePreview({ tasks, groups, mode }) {
  const [seed, setSeed] = useState(0);
  // Re-drawn only when the tasks, their placements, the groups or the mode change (not on every keystroke).
  const key = tasks.map((t) => `${t.id}:${taskPlacement(t)}`).join() + '|' + groups.map((g) => g.id).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const routes = useMemo(() => buildRoutes(tasks, groups, mode), [key, mode, seed]);
  if (!tasks.length) return <div className="dim" style={{ fontSize: 13 }}>אחרי שתוסיפו משימות תופיע כאן תצוגה מקדימה של הסדר.</div>;
  const num = Object.fromEntries(tasks.map((t, i) => [t.id, i + 1]));
  const place = Object.fromEntries(tasks.map((t) => [t.id, taskPlacement(t)]));
  const steps = routes[groups[0]?.id]?.length || 0;
  const free = tasks.filter((t) => taskPlacement(t) === 'free').length;
  const cell = { padding: '4px 8px', fontSize: 13, fontWeight: 700, textAlign: 'center' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...cell, textAlign: 'right' }} className="dim">קבוצה / שלב</th>
              {[...Array(steps).keys()].map((k) => <th key={k} style={cell} className="dim">{k + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.id} style={{ borderTop: '1px solid var(--border)' }}>
                <td style={{ ...cell, textAlign: 'right', borderRight: `4px solid ${g.color}`, whiteSpace: 'nowrap' }}>{g.name}</td>
                {(routes[g.id] || []).map((id, k) => (
                  <td key={k} style={{ ...cell, color: place[id] === 'free' ? 'var(--text)' : 'var(--text-dim)' }} title={place[id] === 'bonus' ? 'בונוס' : ''}>
                    {num[id]}{place[id] === 'bonus' && '*'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12 }} className="dim">
        <span>המספרים הם מספרי המשימות ברשימה.{tasks.some((t) => taskPlacement(t) === 'bonus') && ' * = בונוס, אפשר לדלג.'}</span>
        {mode === 'random' && (
          <button type="button" className="btn btn-secondary" onClick={() => setSeed((x) => x + 1)} style={{ fontSize: 12, padding: '4px 10px', ...inl }}>
            <Icon name="refresh" size={14} /> דוגמה אחרת
          </button>
        )}
      </div>
      {mode === 'random' && <div className="dim" style={{ fontSize: 12 }}>זו דוגמה. הסדר האמיתי נקבע כשהמנחה מתחיל את הפעילות, ולא משתנה אחר כך.</div>}
      {mode !== 'same' && free < groups.length && (
        <div style={{ fontSize: 12, color: '#fbbf24' }}><Icon name="warn" size={13} /> יש יותר קבוצות ממשימות חופשיות, אז בחלק מהשלבים שתי קבוצות יהיו באותה משימה.</div>
      )}
    </div>
  );
}

// A task is an ordered list of stages (see normalizeTask in questRun.js): 🧩 a riddle that leads
// to a place, 📷 a photo mission, ❓ a multiple-choice question. Any order, types may repeat, one
// stage is enough.
const emptyStage = (type) => {
  const base = { id: generateId(), type, text: '', imageURL: '', timed: false };
  if (type === 'riddle') return { ...base, prompt: RIDDLE_PROMPT_DEFAULT };
  if (type === 'photo') return { ...base, description: '' };
  return { ...base, options: ['', '', '', ''], correctIndex: 0, answerImageURL: '', explanation: '', questionKind: 'choice' };
};
const emptyTask = (firstType = 'question') => ({ id: generateId(), kind: 'stages', adminTitle: '', adminImageURL: '', hint: '', stages: [emptyStage(firstType)] });

// Editor state for a saved task (older tasks are read into stages; nothing is dropped).
const editableTask = (t) => normalizeTask(t);

const STAGE_HELP = {
  riddle: 'חידה שמובילה למקום. המשתתפים לוחצים "הגענו!" כשהם שם.',
  photo: 'משימה במקום. המשתתפים מעלים תמונה עם כותרת.',
  question: 'כמו שאלה בחידון: 4 תשובות, אחת נכונה. אפשר למדוד זמן.',
};


// A task can be saved half-done; what's still missing is flagged with ⚠️ (on the stage, the
// closed task row and the activity card): a riddle without its text, a photo mission without its
// text, a question without its text, with fewer than 2 answers, or whose correct answer is empty.
function stageProblem(s) {
  if (s.type === 'riddle') return s.text.trim() ? '' : 'חסר טקסט החידה';
  if (s.type === 'photo') return s.text.trim() ? '' : 'חסר טקסט המשימה';
  if (!s.text.trim()) return 'חסר טקסט השאלה';
  if (s.questionKind === 'open') return '';
  if (s.options.filter((o) => o.trim()).length < 2) return 'צריך לפחות 2 תשובות';
  if (!s.options[s.correctIndex]?.trim()) return 'לא סומנה תשובה נכונה';
  return '';
}
// [{n, problem}] for every stage with something missing.
const taskProblems = (t) => normalizeTask(t).stages.map((s, i) => ({ n: i + 1, problem: stageProblem(s) })).filter((x) => x.problem);
const problemsText = (t, list = taskProblems(t)) => list.map((x) => (normalizeTask(t).stages.length > 1 ? `שלב ${x.n}: ${x.problem}` : x.problem)).join(' · ');
const missingLabel = (list) => `חסרים נתונים ${list.length === 1 ? 'בשלב' : 'בשלבים'} ${list.map((x) => x.n).join(', ')}`;
const STAGE_LABELS = Object.fromEntries(Object.entries(STAGE_TYPES).map(([k, v]) => [k, v.label]));
const inl = { display: 'inline-flex', alignItems: 'center', gap: 6 };
const warnChip = { borderRadius: 999, padding: '4px 12px', fontSize: 13, fontWeight: 700, background: 'rgba(245,158,11,0.15)', border: '1px solid #f59e0b', color: '#fbbf24' };
const taskUploading = (t) => t.stages.some((s) => s.uploading || s.uploadingAnswer);

// ---- Task editor (design: Figma "Mission editor · Redesign", admin context of the style guide) ----
// A task is a header (number, admin picture, admin title, badges, menu) that opens into its
// stages (each folds open/closed), the "סיום המשימה" fact, a live phone preview and a save bar.

const STAGE_SUBTITLE = { riddle: 'רמז שמוביל לנקודה הבאה.', photo: 'הקבוצה מצלמת ומעלה תמונה.', question: 'אמריקאית' };
const timedNote = 'מודד לכל קבוצה כמה זמן עבר מהרגע שהשלב הופיע עד שסיימו אותו.';

// Upload one picture for the quest (compressed), returning its URL.
async function uploadQuestImage(file, questId, name) {
  const blob = await compressImage(file, { maxDim: 1400, quality: 0.85 });
  const storageRef = sRef(storage, `quest-tasks/${questId}/${name}_${Date.now()}.jpg`);
  await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
  return getDownloadURL(storageRef);
}

// A folding card: the stage's bar (label, type, subtitle, tools) and, when open, its fields.
function StageShell({ n, type, title, subtitle, warning, summary, open, onToggle, tools, children }) {
  return (
    <section className={`qe-stage${open ? ' qe-stage--open' : ''}`}>
      {type && <span className="qe-stage__badge" aria-hidden><Icon name={type} size={14} color="var(--color-primary)" /></span>}
      <div className="qe-stage__bar" onClick={onToggle} role="button" tabIndex={0} aria-expanded={open}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onToggle(); } }}>
        <div className="qe-stage__titles">
          {n != null && <span className="qe-stage__n">שלב {n}:</span>}
          <span className="qe-stage__type">{title}</span>
          {warning
            ? <Badge tone="warning"><Icon name="warn" size={12} /> {warning}</Badge>
            : subtitle && <span className="qe-stage__sub">{subtitle}</span>}
        </div>
        {tools && <div className="qe-tools">{tools}</div>}
      </div>
      {!open && summary && <div className="qe-stage__summary" onClick={onToggle}>{summary}</div>}
      {open && <div className="qe-stage__body">{children}</div>}
    </section>
  );
}

// One stage: its fields by type; picture and timer from its menu.
function StageEditor({ stage, n, count, taskId, questId, open, onToggle, onChange, onMove, onDelete }) {
  const set = (patch) => onChange({ ...stage, ...patch });
  const fileRef = useRef(null);
  const problem = stageProblem(stage);

  async function uploadImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    set({ uploading: true });
    try {
      set({ imageURL: await uploadQuestImage(file, questId, `${taskId}_${stage.id}`), uploading: false });
    } catch (err) {
      console.error(err);
      alert('העלאת התמונה נכשלה');
      set({ uploading: false });
    }
  }

  const tools = (
    <>
      <MoveButtons onUp={() => onMove(-1)} onDown={() => onMove(1)} upDisabled={n === 1} downDisabled={n === count} upLabel="הזזת השלב למעלה" downLabel="הזזת השלב למטה" />
      <Menu label="פעולות לשלב" items={[
        stage.imageURL
          ? { label: 'הסרת התמונה', icon: 'image', onClick: () => set({ imageURL: '' }) }
          : { label: 'הוספת תמונה', icon: 'imagePlus', onClick: () => { if (!open) onToggle(); fileRef.current?.click(); } },
        { label: 'מדידת זמן', icon: 'timer', checked: !!stage.timed, onClick: () => set({ timed: !stage.timed }) },
        count > 1 && { separator: true },
        count > 1 && { label: 'מחיקת השלב', icon: 'trash', danger: true, onClick: onDelete },
      ]} />
    </>
  );

  const image = (stage.imageURL || stage.uploading) && (
    <div className="qe-stage__image">
      <ImageUploadField id={`img-${taskId}-${stage.id}`} imageURL={stage.imageURL} uploading={!!stage.uploading} onUpload={uploadImage} height={120} radius={8} />
      <span className="qe-hint">{stage.uploading ? 'מעלה...' : 'מוצגת למשתתפים'}</span>
    </div>
  );

  let fields = null;
  if (stage.type === 'riddle') {
    fields = (
      <>
        <TextArea label="נוסח החידה" rows={3} value={stage.text} onChange={(e) => set({ text: e.target.value })} />
        <Input label='ההנחיה מעל הכפתור "הגענו!" (ריק = בלי הנחיה)' value={stage.prompt ?? RIDDLE_PROMPT_DEFAULT} onChange={(e) => set({ prompt: e.target.value })} />
      </>
    );
  } else if (stage.type === 'photo') {
    fields = (
      <>
        <TextArea label="המשימה" rows={3} value={stage.text} onChange={(e) => set({ text: e.target.value })} />
        <Input label="הנחיה למשתתפים (לא חובה)" value={stage.description} onChange={(e) => set({ description: e.target.value })} />
      </>
    );
  } else {
    fields = (
      <>
        <TextArea label="נוסח השאלה" rows={3} value={stage.text} onChange={(e) => set({ text: e.target.value })} />
        <div className="qe-divider" />
        {stage.questionKind === 'open' ? (
          <div className="qe-hint">שאלה פתוחה ישנה: המשתתפים מקלידים תשובה חופשית.</div>
        ) : (
          <>
            <div>
              <div className="qe-subhead">אפשרויות תשובה</div>
              <div className="qe-hint">סמנו את התשובה הנכונה בעיגול שליד האפשרות.</div>
            </div>
            <ChoiceList
              options={stage.options}
              correctIndex={stage.correctIndex}
              onChange={(i, v) => set({ options: stage.options.map((o, j) => (j === i ? v : o)) })}
              onCorrect={(i) => set({ correctIndex: i })}
            />
          </>
        )}
        <div className="qe-divider" />
        <TextArea label="הסבר / עובדה אחרי התשובה (לא חובה)" rows={2} value={stage.explanation} onChange={(e) => set({ explanation: e.target.value })} />
      </>
    );
  }

  return (
    <StageShell
      n={n} type={stage.type} title={STAGE_TYPES[stage.type].label}
      subtitle={STAGE_SUBTITLE[stage.type]} warning={problem}
      summary={stage.text?.trim()}
      open={open} onToggle={onToggle} tools={tools}
    >
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={uploadImage} />
      {image}
      {fields}
      {stage.timed && <div className="qe-hint" title={timedNote}><Icon name="timer" size={13} /> מדידת זמן פועלת בשלב הזה</div>}
    </StageShell>
  );
}

// The stage types to choose from (a new task's first stage, or "הוסף שלב").
function StageTypePicker({ onPick, compact }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${compact ? 160 : 220}px, 1fr))`, gap: 'var(--space-2)' }}>
      {Object.entries(STAGE_TYPES).map(([type, t]) => (
        <button key={type} type="button" className="ui-btn ui-btn--secondary qe-pick" onClick={() => onPick(type)}>
          <span className="qe-pick__title"><Icon name={type} size={compact ? 18 : 22} color="var(--color-primary)" /> {t.label}</span>
          <span className="qe-hint">{STAGE_HELP[type]}</span>
        </button>
      ))}
    </div>
  );
}

// The task's admin-only picture: upload, replace (top corner button) or empty placeholder.
function AdminImage({ task, questId, onChange }) {
  const [uploading, setUploading] = useState(false);
  const id = `admin-img-${task.id}`;
  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      onChange(await uploadQuestImage(file, questId, `${task.id}_admin`));
    } catch (err) {
      console.error(err);
      alert('העלאת התמונה נכשלה');
    } finally {
      setUploading(false);
    }
  }
  return (
    <div className="qe-admin-img" onClick={(e) => e.stopPropagation()} title="תמונה למנהל בלבד, המשתתפים לא רואים אותה">
      <input type="file" accept="image/*" id={id} style={{ display: 'none' }} onChange={upload} />
      {task.adminImageURL ? (
        <>
          <img src={task.adminImageURL} alt="" />
          <label htmlFor={id} className="qe-admin-img__replace" aria-label="החלפת התמונה"><Icon name="replace" size={18} /></label>
        </>
      ) : (
        <label htmlFor={id} className="qe-admin-img__empty">
          <Icon name="imagePlus" size={22} />
          <span>{uploading ? 'מעלה...' : 'תמונה למנהל'}</span>
        </label>
      )}
      {uploading && task.adminImageURL && <span className="qe-admin-img__busy">מעלה...</span>}
    </div>
  );
}

const PLACEMENT_LABELS = Object.fromEntries(TASK_PLACEMENTS);

function TaskCard({ task, quest, index, total, questId, onChange, onDelete, onMove, onPreview, onSave, onEdit, onCancelEdit }) {
  const open = !task.saved;
  const [addingStage, setAddingStage] = useState(false);
  // Which stages are unfolded, and which one the live preview shows.
  const firstOpen = () => (task.stages.find((s) => stageProblem(s)) || task.stages[0])?.id;
  const [openStages, setOpenStages] = useState(() => new Set([firstOpen()]));
  const [focusId, setFocusId] = useState(firstOpen);
  const [finishOpen, setFinishOpen] = useState(false);
  const toggleStage = (id) => setOpenStages((cur) => {
    const next = new Set(cur);
    if (next.has(id)) next.delete(id); else { next.add(id); setFocusId(id); }
    return next;
  });

  const setStages = (stages) => onChange({ ...task, stages });
  const changeStage = (i, s) => { setFocusId(s.id); setStages(task.stages.map((x, j) => (j === i ? s : x))); };
  const moveStage = (i, d) => {
    const t = i + d;
    if (t < 0 || t >= task.stages.length) return;
    const copy = [...task.stages];
    [copy[i], copy[t]] = [copy[t], copy[i]];
    setStages(copy);
  };
  const deleteStage = (i) => {
    if (task.stages.length <= 1) return;
    if (!confirm('למחוק את השלב?')) return;
    setStages(task.stages.filter((_, j) => j !== i));
  };
  const addStage = (type) => {
    const s = emptyStage(type);
    setStages([...task.stages, s]);
    setOpenStages((cur) => new Set(cur).add(s.id));
    setFocusId(s.id);
    setAddingStage(false);
  };

  const problems = taskProblems(task);
  const placement = taskPlacement(task);
  const menu = (
    <Menu label="פעולות למשימה" items={[
      { label: 'תצוגה למשתתף', icon: 'phone', onClick: onPreview },
      { separator: true },
      { heading: 'מיקום בסדר המשימות' },
      ...TASK_PLACEMENTS.map(([v, text]) => ({ label: text, selected: placement === v, onClick: () => onChange({ ...task, placement: v }) })),
      task.adminImageURL && { separator: true },
      task.adminImageURL && { label: 'הסרת תמונת המשימה', icon: 'image', onClick: () => onChange({ ...task, adminImageURL: '' }) },
      { separator: true },
      { label: 'מחיקת המשימה', icon: 'trash', danger: true, onClick: onDelete },
    ]} />
  );

  const header = (
    <header className={`qe-head${open ? '' : ' qe-head--closed'}`} onClick={open ? undefined : onEdit} title={open ? undefined : 'פתיחה לעריכה'}>
      <div className="qe-num">{index + 1}</div>
      <AdminImage task={task} questId={questId} onChange={(url) => onChange({ ...task, adminImageURL: url })} />
      <div className="qe-details">
        {open ? (
          <Input label="כותרת המשימה (רק למנהל)" value={task.adminTitle} placeholder={taskTitle(task)} onChange={(e) => onChange({ ...task, adminTitle: e.target.value })} onClick={(e) => e.stopPropagation()} />
        ) : (
          <>
            <span className="ui-field__label">כותרת המשימה (רק למנהל)</span>
            <div className="qe-title">{taskAdminTitle(task) || <span className="qe-hint">(משימה בלי כותרת)</span>}</div>
          </>
        )}
        <div className="qe-badges">
          <Badge tone="accent">{PLACEMENT_LABELS[placement]}</Badge>
          <Badge><StageChain stages={task.stages} labels={STAGE_LABELS} size={13} /></Badge>
          {taskTimed(task) && <Badge><Icon name="timer" size={13} /> מדידת זמן</Badge>}
          {problems.length > 0 && <Badge tone="warning"><Icon name="warn" size={12} /> {missingLabel(problems)}</Badge>}
        </div>
      </div>
      <div className="qe-tools" onClick={(e) => e.stopPropagation()}>
        <MoveButtons onUp={() => onMove(-1)} onDown={() => onMove(1)} upDisabled={index === 0} downDisabled={index === total - 1} upLabel="הזזת המשימה למעלה" downLabel="הזזת המשימה למטה" />
        {menu}
      </div>
    </header>
  );

  if (!open) return <div className="theme-admin qe-task">{header}</div>;

  const focusIndex = Math.max(0, task.stages.findIndex((s) => s.id === focusId));
  const previewTask = { ...task, stages: [task.stages[focusIndex]] };
  return (
    <div className="theme-admin qe-task qe-task--open">
      {header}
      <div className="qe-work">
        <div className="qe-stages">
          {task.stages.map((s, i) => (
            <StageEditor
              key={s.id}
              stage={s} n={i + 1} count={task.stages.length} taskId={task.id} questId={questId}
              open={openStages.has(s.id)} onToggle={() => toggleStage(s.id)}
              onChange={(u) => changeStage(i, u)} onMove={(d) => moveStage(i, d)} onDelete={() => deleteStage(i)}
            />
          ))}

          <StageShell title="סיום המשימה" summary={task.hint?.trim()} open={finishOpen || !task.hint?.trim()} onToggle={() => setFinishOpen((o) => !o)}>
            <Input label="עובדה מעניינת לסיום המשימה (לא חובה)" value={task.hint} onChange={(e) => onChange({ ...task, hint: e.target.value })} />
          </StageShell>

          {addingStage ? (
            <section className="qe-stage qe-stage--open">
              <div className="qe-stage__bar" style={{ cursor: 'default' }}>
                <div className="qe-stage__titles"><span className="qe-stage__type">איזה שלב להוסיף?</span></div>
                <div className="qe-tools"><IconButton icon="close" label="ביטול" size="sm" variant="secondary" onClick={() => setAddingStage(false)} /></div>
              </div>
              <div className="qe-stage__body"><StageTypePicker onPick={addStage} compact /></div>
            </section>
          ) : (
            <Button variant="secondary" icon="plus" block className="qe-add" onClick={() => setAddingStage(true)}>הוסף שלב</Button>
          )}
        </div>

        <aside className="qe-preview">
          <div className="qe-preview__title"><Icon name="phone" size={16} /> כך המשתתפים רואים (מתעדכן תוך כדי הקלדה)</div>
          <div className="qe-hint">שלב {focusIndex + 1} מתוך {task.stages.length}. לחיצה על שלב מציגה אותו כאן.</div>
          <TaskLivePreview quest={quest} task={previewTask} index={index} total={total} width={292} resetKey={task.stages[focusIndex]?.id} />
        </aside>
      </div>

      <footer className="qe-foot">
        <Button icon="check" disabled={taskUploading(task)} onClick={onSave}>שמירה</Button>
        <Button variant="secondary" onClick={onCancelEdit}>ביטול</Button>
        <div className="qe-foot__msg">
          {problems.length > 0 && <><Icon name="warn" size={14} /> אפשר לשמור, אבל עוד חסר: {problemsText(task, problems)}</>}
        </div>
      </footer>
    </div>
  );
}

// A sample task in the real editor, for the style guide (nothing is saved).
const DEMO_TASK = {
  id: 'demo', kind: 'stages', adminTitle: 'מאיץ חלקיקים', adminImageURL: '', hint: '', placement: 'free',
  stages: [
    { id: 'd1', type: 'riddle', text: 'מה דוקר בלי לזוז ופורח בלי לבקש מים כל יום? חפשו את הגינה שבה הוא גדל.', imageURL: '', prompt: 'כשתגיעו לגינת הקקטוסים, לחצו על "הגענו!".', timed: false },
    { id: 'd2', type: 'photo', text: '', description: 'צלמו כמה שיותר ילדי הקבוצה', imageURL: '', timed: false },
    { id: 'd3', type: 'question', text: 'על שם מי מוקדשת גינת הקקטוסים?', imageURL: '', options: ['ישראל ורבקה זיו', 'ורה וחיים ויצמן', 'חנה ואמנון כדורי', 'משפחת קלור'], correctIndex: 2, answerImageURL: '', explanation: '', timed: true, questionKind: 'choice' },
  ],
};
export function TaskCardDemo() {
  const [task, setTask] = useState({ ...DEMO_TASK, saved: false });
  const quest = { id: 'demo', title: 'דוגמה', tasks: [task], groups: [{ id: 'g1', name: 'הנשרים', color: '#FFD84D' }] };
  return (
    <TaskCard
      task={task} quest={quest} index={2} total={5} questId="demo"
      onChange={setTask} onDelete={() => {}} onMove={() => {}} onPreview={() => {}}
      onSave={() => setTask((t) => ({ ...t, saved: true }))} onEdit={() => setTask((t) => ({ ...t, saved: false }))} onCancelEdit={() => setTask((t) => ({ ...t, saved: true }))}
    />
  );
}

// What's stored per task: its stages, without editor-only flags.
function cleanStage(s) {
  const timed = s.timed ? true : null;
  if (s.type === 'riddle') return { id: s.id, type: s.type, text: s.text, imageURL: s.imageURL || null, prompt: typeof s.prompt === 'string' ? s.prompt : RIDDLE_PROMPT_DEFAULT, timed };
  if (s.type === 'photo') return { id: s.id, type: s.type, text: s.text, description: s.description || null, imageURL: s.imageURL || null, timed };
  return {
    id: s.id, type: 'question', text: s.text, imageURL: s.imageURL || null, options: s.options, correctIndex: s.correctIndex ?? 0,
    answerImageURL: s.answerImageURL || null, explanation: s.explanation || null, timed,
    questionKind: s.questionKind === 'open' ? 'open' : null,
  };
}
function cleanTasks(tasks) {
  return tasks.map((t) => ({ id: t.id, kind: 'stages', adminTitle: t.adminTitle?.trim() || null, adminImageURL: t.adminImageURL || null, hint: t.hint || null, placement: taskPlacement(t) === 'free' ? null : t.placement, stages: t.stages.map(cleanStage) }));
}
function SaveErrorBox() {
  return (
    <div className="card" style={{ padding: 16, border: '1px solid #ef4444', textAlign: 'right', fontSize: 14 }}>
      <div style={{ fontWeight: 800, marginBottom: 4 }}><Icon name="warn" size={16} /> הפעילות לא נשמרה</div>
      Firebase חסם את השמירה. בדקי את החיבור לאינטרנט ונסי שוב. כל עוד ההודעה מופיעה, השינויים לא נשמרו.
    </div>
  );
}

// Settings for an activity (name, cover, game settings, teams), in a modal over the list, like
// QuizSettingsModal does for quizzes. For a brand new activity it creates the document once a
// name is typed. Only these fields are written; tasks belong to QuestTasksBuilder.
export function QuestSettingsModal({ quest, onClose, onGoToTasks }) {
  const [questId] = useState(() => quest?.id || generateId());
  const [createdAt] = useState(() => quest?.createdAt || Date.now());
  const [title, setTitle] = useState(quest?.title || '');
  const [coverImageURL, setCoverImageURL] = useState(quest?.coverImageURL || '');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [settings, setSettings] = useState({ ...DEFAULT_QUEST_SETTINGS, ...(quest?.settings || {}) });
  const [groups, setGroups] = useState(() => (quest?.groups?.length ? quest.groups : [emptyGroup(0), emptyGroup(1)]));
  const [saveState, setSaveState] = useState('');
  const [proceeding, setProceeding] = useState(false);

  // Same as the quiz cover: resized to 1920px and stored under covers/.
  async function handleCoverImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const blob = await compressImage(file, { maxDim: 1920, quality: 0.85 });
      const storageRef = sRef(storage, `covers/quest-${questId}.jpg`);
      await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
      setCoverImageURL(await getDownloadURL(storageRef));
    } catch (err) {
      console.error(err);
      alert('העלאת התמונה נכשלה');
    } finally {
      setUploadingCover(false);
    }
  }

  const stateRef = useRef();
  stateRef.current = { title, coverImageURL, settings, groups };
  const initialRef = useRef(null);
  if (initialRef.current === null) initialRef.current = JSON.stringify(stateRef.current);

  function buildPayload(s) {
    return {
      title: s.title.trim(),
      createdAt,
      coverImageURL: s.coverImageURL || null,
      settings: s.settings,
      groups: s.groups.map(({ id, name, color }) => ({ id, name, color })),
    };
  }

  async function persist(s = stateRef.current) {
    if (!s.title.trim()) return true;
    try {
      await update(ref(db, `quests/${questId}`), buildPayload(s));
      setSaveState('saved');
      return true;
    } catch (err) {
      console.error(err);
      setSaveState('error');
      return false;
    }
  }

  useEffect(() => {
    if (!title.trim()) return undefined;
    if (JSON.stringify(stateRef.current) === initialRef.current) return undefined;
    const timer = setTimeout(() => { persist(); }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, coverImageURL, settings, groups]);

  async function handleClose() {
    if (JSON.stringify(stateRef.current) !== initialRef.current && !(await persist())) return;
    onClose();
  }

  async function handleDelete() {
    if (!confirm('למחוק את הפעילות? הפעולה לא ניתנת לביטול.')) return;
    await remove(ref(db, `quests/${questId}`));
    onClose();
  }

  async function handleGoToTasks() {
    if (!title.trim()) return;
    setProceeding(true);
    try {
      if (!(await persist())) return;
      onGoToTasks({ ...(quest || {}), id: questId, ...buildPayload(stateRef.current), tasks: quest?.tasks || [] });
    } finally {
      setProceeding(false);
    }
  }

  const setSetting = (key) => (v) => setSettings((s) => ({ ...s, [key]: v }));

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, overflowY: 'auto',
    }}>
      <div className="card pop-in" style={{ width: '100%', maxWidth: 640, padding: 28, display: 'flex', flexDirection: 'column', gap: 20, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="title" style={{ fontSize: 22, ...inl, gap: 8 }}><Icon name="settings" size={22} /> הגדרות פעילות משימות וצילום</div>
          <button type="button" onClick={handleClose} title="סגירה" style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 10, width: 36, height: 36, cursor: 'pointer', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CloseIcon size={18} /></button>
        </div>

        {saveState === 'error' && <SaveErrorBox />}

        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ width: 188, flexShrink: 0 }}>
            <ImageUploadField id="quest-cover-image" imageURL={coverImageURL} uploading={uploadingCover} onUpload={handleCoverImage} height={125} radius={12} />
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <input
              className="input"
              style={{ width: '100%', fontSize: 20, fontWeight: 700, textAlign: 'right' }}
              placeholder="שם הפעילות"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Toggle label="שיוך לקבוצות:" value={settings.groupAssignment} options={[['pick', 'המשתתפים בוחרים'], ['auto', 'המערכת משבצת']]} onChange={setSetting('groupAssignment')} />
          <Toggle label="שם הקבוצה:" value={settings.groupRename} options={[[true, 'הקבוצה יכולה לשנות'], [false, 'רק המנחה קובע']]} onChange={setSetting('groupRename')} />
          <Toggle label="קצב המשימות:" value={settings.pacing} options={[['self', 'כל קבוצה בקצב שלה'], ['host', 'המנחה מקדם את כולם']]} onChange={setSetting('pacing')} />
          <Toggle label="ניקוד:" value={settings.scoring} options={[[false, 'בלי ניקוד'], [true, 'עם ניקוד']]} onChange={setSetting('scoring')} />
          <Toggle label="תשובה שגויה בשאלה אמריקאית:" value={!!settings.secondChance} options={[[false, 'בלי הזדמנות נוספת'], [true, 'הזדמנות שנייה ואחרונה']]} onChange={setSetting('secondChance')} />
          {settings.scoring && (
            <>
              <PointsFields points={settings.points} onChange={setSetting('points')} />
              <Toggle label="המשתתפים רואים את הניקוד במהלך המשחק:" value={settings.showScore !== false} options={[[true, 'כן'], [false, 'לא']]} onChange={setSetting('showScore')} />
            </>
          )}
          <Toggle label="גלריית תמונות:" value={settings.galleryReveal} options={[['live', 'כולם רואים הכל בזמן אמת'], ['end', 'כל קבוצה רואה רק את שלה עד החשיפה']]} onChange={setSetting('galleryReveal')} />
          <Toggle label="סדר המשימות:" value={settings.taskOrder} options={TASK_ORDER_MODES} onChange={setSetting('taskOrder')} />
          <div className="dim" style={{ fontSize: 12, marginTop: -8 }}>
            {settings.taskOrder === 'same' && 'כל הקבוצות עושות את אותה משימה באותו זמן.'}
            {settings.taskOrder === 'rotation' && 'כל קבוצה מתחילה במשימה אחרת וממשיכה לפי הסדר (1234, 2341, ...).'}
            {settings.taskOrder === 'random' && 'סדר מעורבב לכל קבוצה, ובכל שלב כל קבוצה במשימה אחרת.'}
            {' '}משימות שסומנו ראשונה, אחרונה או בונוס נשארות במקומן.
          </div>
          <RoutePreview tasks={(quest?.tasks || []).map(normalizeTask)} groups={groups} mode={settings.taskOrder} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="dim" style={{ fontSize: 14, fontWeight: 600 }}>קבוצות ({groups.length}):</span>
            <button type="button" className="btn btn-secondary" style={{ fontSize: 13, padding: '7px 14px', display: 'flex', alignItems: 'center', gap: 6 }} onClick={() => setGroups((g) => [...g, emptyGroup(g.length)])}>
              <PlusIcon size={16} /> הוסף קבוצה
            </button>
          </div>
          {groups.map((g, i) => (
            <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="color"
                value={g.color}
                onChange={(e) => setGroups((gs) => gs.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))}
                style={{ width: 36, height: 36, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
                title="צבע הקבוצה"
              />
              <input
                className="input"
                style={{ flex: 1, textAlign: 'right', borderRight: `6px solid ${g.color}` }}
                value={g.name}
                placeholder="שם הקבוצה"
                onChange={(e) => setGroups((gs) => gs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              />
              <button type="button" className="btn btn-secondary" disabled={groups.length <= 1} onClick={() => setGroups((gs) => gs.filter((_, j) => j !== i))} title="מחיקה" style={{ padding: '8px 12px' }}><TrashIcon size={16} /></button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span className="dim" style={{ fontSize: 13 }}>{saveState === 'saved' ? <><Icon name="check" size={13} /> נשמר אוטומטית</> : ' '}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={handleClose}>סגירה</button>
              <button type="button" className="btn" disabled={!title.trim() || proceeding} onClick={handleGoToTasks} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {proceeding ? 'שומר...' : <>הוספת משימות ⟶</>}
              </button>
            </div>
            {quest && (
              <button type="button" onClick={handleDelete} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#ef4444', fontSize: 12, textDecoration: 'underline' }}>
                מחיקת פעילות
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Task builder for an existing activity, like QuestionsBuilder for quizzes: the activity card on
// top, then the tasks. Only the `tasks` field is written here.
export function QuestTasksBuilder({ quest, onDone, onEditSettings }) {
  const questId = quest.id;
  const [tasks, setTasks] = useState(() =>
    quest.tasks?.length
      ? quest.tasks.map((t) => ({ ...editableTask(t), saved: true }))
      : []
  );
  const [saveState, setSaveState] = useState('');
  const [choosingKind, setChoosingKind] = useState(() => !quest.tasks?.length);
  const chooserRef = useRef(null);
  const [taskPreviewIndex, setTaskPreviewIndex] = useState(null);

  // Same flow as the quiz question editor: tasks show collapsed; "עריכת משימה" opens one,
  // "ביטול" restores what it was before editing. Edits still autosave as you type.
  const patchTask = (i, patch) => setTasks((ts) => ts.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const editTask = (i) => setTasks((ts) => ts.map((x, j) => (j === i ? { ...x, saved: false, _snapshot: { ...x } } : x)));
  const cancelEditTask = (i) => setTasks((ts) => {
    const t = ts[i];
    if (t._snapshot) return ts.map((x, j) => (j === i ? { ...t._snapshot, saved: true } : x));
    return ts.filter((_, j) => j !== i); // a brand-new task that was never saved
  });
  const canAddNext = tasks.every((t) => t.saved);

  const stateRef = useRef();
  stateRef.current = { tasks };
  // Compare only what's stored, so opening/closing a task for editing doesn't count as a change.
  const storedJSON = (s) => JSON.stringify(cleanTasks(s.tasks));
  // What's in the database now (so going back to it, e.g. "ביטול" after an autosave, is saved too).
  const savedRef = useRef(null);
  if (savedRef.current === null) savedRef.current = storedJSON(stateRef.current);

  async function persist(s = stateRef.current) {
    try {
      const json = storedJSON(s);
      await update(ref(db, `quests/${questId}`), { tasks: cleanTasks(s.tasks) });
      savedRef.current = json;
      setSaveState('saved');
      return true;
    } catch (err) {
      console.error(err);
      setSaveState('error');
      return false;
    }
  }

  useEffect(() => {
    if (storedJSON(stateRef.current) === savedRef.current) return undefined;
    const timer = setTimeout(() => { persist(); }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks]);

  async function handleDone() {
    // Stay on the page if the save failed, so the error is seen instead of the work silently vanishing.
    if (storedJSON(stateRef.current) !== savedRef.current && !(await persist())) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onDone();
  }

  function moveTask(idx, delta) {
    setTasks((ts) => {
      const t = idx + delta;
      if (t < 0 || t >= ts.length) return ts;
      const copy = [...ts];
      [copy[idx], copy[t]] = [copy[t], copy[idx]];
      return copy;
    });
  }

  // The card on top reflects the live task edits (count, preview, launch).
  const liveQuest = { ...quest, tasks: cleanTasks(tasks) };
  const addButtons = (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={!canAddNext}
        title={canAddNext ? '' : 'קודם שמרי את המשימה הפתוחה'}
        onClick={() => { setChoosingKind(true); setTimeout(() => chooserRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0); }}
        style={{ display: 'flex', alignItems: 'center', gap: 8 }}
      >
        <span>הוסף משימה</span><PlusIcon size={22} />
      </button>
    </>
  );
  function addTask(firstType) {
    setTasks((t) => [...t, { ...emptyTask(firstType), saved: false }]);
    setChoosingKind(false);
  }
  // "הוסף משימה" asks which of the two kinds to add.
  const kindChooser = (
    <div ref={chooserRef} className="card pop-in" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14, border: '2px dashed var(--accent)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="title" style={{ fontSize: 18 }}>משימה חדשה · באיזה שלב להתחיל?</div>
        {tasks.length > 0 && <button type="button" onClick={() => setChoosingKind(false)} title="ביטול" style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 10, width: 34, height: 34, cursor: 'pointer', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CloseIcon size={16} /></button>}
      </div>
      <StageTypePicker onPick={addTask} />
      <div className="dim" style={{ fontSize: 13, textAlign: 'right' }}>אחרי זה אפשר להוסיף עוד שלבים ולשנות את הסדר שלהם.</div>
    </div>
  );

  return (
    <div style={{ width: '100%', maxWidth: 1000, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{
        width: '100%', background: '#1a1531', border: '1px solid #342e5b', borderRadius: 16,
        padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16,
      }}>
        <div style={{ textAlign: 'right' }}>
          <div className="title" style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>עריכת משימות <SettingsIcon size={20} /></div>
          <div className="dim" style={{ fontSize: 13, marginTop: 4 }}>
            <span>ניהול חידונים</span><span> / </span>
            <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={handleDone}>החידונים שלי</span>
            <span> / </span><span>{quest.title}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>{addButtons}</div>
      </div>

      {saveState === 'error' && <SaveErrorBox />}

      <QuestCard quest={liveQuest} onEditSettings={onEditSettings} />



      {tasks.map((t, i) => (
        <TaskCard
          key={t.id}
          task={t}
          quest={liveQuest}
          index={i}
          total={tasks.length}
          questId={questId}
          onChange={(u) => setTasks((ts) => ts.map((x, j) => (j === i ? u : x)))}
          onDelete={() => setTasks((ts) => ts.filter((_, j) => j !== i))}
          onMove={(d) => moveTask(i, d)}
          onPreview={() => setTaskPreviewIndex(i)}
          onSave={() => patchTask(i, { saved: true, _snapshot: undefined })}
          onEdit={() => editTask(i)}
          onCancelEdit={() => cancelEditTask(i)}
        />
      ))}

      {taskPreviewIndex !== null && (
        <QuestPreviewModal quest={liveQuest} phone onlyTaskIndex={taskPreviewIndex} onClose={() => setTaskPreviewIndex(null)} />
      )}

      {choosingKind && canAddNext ? kindChooser : <div style={{ display: 'flex', gap: 10 }}>{addButtons}</div>}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button type="button" className="btn" onClick={handleDone} style={{ fontSize: 18, ...inl, gap: 8 }}><Icon name="save" size={20} /> סיום עריכה ({tasks.length} משימות)</button>
        {saveState === 'saved' && <span className="dim" style={{ fontSize: 13 }}><Icon name="check" size={13} /> הכל נשמר אוטומטית</span>}
      </div>
    </div>
  );
}
// The quest card in the admin list. Mirrors the quiz card: actions, reorder arrows, and the
// permanent join link/QR (same link every launch, so it can be shared ahead of time).
export function QuestCard({ quest, onDuplicate, onEditSettings, onEditTasks, onMoveUp, onMoveDown, moveUpDisabled, moveDownDisabled }) {
  const navigate = useNavigate();
  const [launching, setLaunching] = useState(false);
  const [joinCode, setJoinCode] = useState(quest.joinCode || null);
  const [preview, setPreview] = useState(null); // null | 'desktop' | 'phone'
  const hasTasks = (quest.tasks || []).length > 0;
  const runnable = hasTasks && (quest.groups || []).length > 0;

  useEffect(() => { setJoinCode(quest.joinCode || null); }, [quest.joinCode]);

  // Is a run of this activity in progress right now (lobby or running, not ended)?
  const [runStatus, setRunStatus] = useState(null);
  useEffect(() => {
    if (!joinCode) { setRunStatus(null); return undefined; }
    return onValue(ref(db, `questRuns/${joinCode}/status`), (snap) => setRunStatus(snap.val()), () => setRunStatus(null));
  }, [joinCode]);
  const runLive = runStatus === 'lobby' || runStatus === 'running';

  useEffect(() => {
    if (joinCode) return undefined;
    let cancelled = false;
    generateUniqueQuestPin().then(async (code) => {
      if (cancelled) return;
      setJoinCode(code);
      await update(ref(db, `quests/${quest.id}`), { joinCode: code });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.id]);

  async function resetJoinCode() {
    if (!confirm('לאפס את הקישור? הקישור וה-QR הישנים יפסיקו לעבוד.')) return;
    const oldCode = joinCode;
    const newCode = await generateUniqueQuestPin();
    setJoinCode(newCode);
    await update(ref(db, `quests/${quest.id}`), { joinCode: newCode });
    if (oldCode) {
      try {
        const old = (await get(ref(db, `questRuns/${oldCode}`))).val();
        if (old) await deleteRunPhotos(oldCode, old);
        await remove(ref(db, `questRuns/${oldCode}`));
      } catch (err) { console.error(err); }
    }
  }


  async function handleLaunch() {
    // Not blocking: half-done tasks can still be launched, after a heads-up.
    if (incomplete.length && !confirm(`${incomplete.length === 1 ? 'משימה אחת חסרה' : `${incomplete.length} משימות חסרות`} נתונים (משימה ${incomplete.map((x) => x.n).join(', ')}). להפעיל בכל זאת?`)) return;
    setLaunching(true);
    try {
      let pin = joinCode;
      if (!pin) {
        pin = await generateUniqueQuestPin();
        setJoinCode(pin);
        await update(ref(db, `quests/${quest.id}`), { joinCode: pin });
      }
      const existing = (await get(ref(db, `questRuns/${pin}`))).val();
      const hasResults = existing && (existing.players || existing.progress);
      if (!hasResults || confirm('יש כבר הפעלה עם משתתפים ותוצאות. להתחיל מחדש ולמחוק אותן, כולל התמונות?\n(ביטול = לחזור להפעלה הקיימת)')) {
        // Starting over clears the old run's photo folder too, so it doesn't fill up with orphans.
        if (hasResults) {
          try { await deleteRunPhotos(pin, existing); } catch (err) { console.error('old photos not deleted', err); }
        }
        await launchQuestRun(quest, pin);
      }
      sessionStorage.setItem('quiz_admin_ok', '1');
      navigate(`/quest-host?pin=${pin}`);
    } catch (err) {
      console.error(err);
      alert('ההפעלה נכשלה');
    } finally {
      setLaunching(false);
    }
  }

  const photoCount = (quest.tasks || []).reduce((n, t) => n + photoStages(t).length, 0);
  const questionCount = (quest.tasks || []).reduce((n, t) => n + questionStages(t).length, 0);
  const s = { ...DEFAULT_QUEST_SETTINGS, ...(quest.settings || {}) };
  const incomplete = (quest.tasks || []).map((t, i) => ({ n: i + 1, problems: taskProblems(t) })).filter((x) => x.problems.length);
  const info = [
    `${(quest.tasks || []).length} משימות`,
    `${questionCount} שאלות`,
    `${photoCount} משימות צילום`,
    `${quest.groups?.length || 0} קבוצות`,
    s.groupAssignment === 'auto' ? 'שיבוץ אוטומטי' : 'בחירת קבוצה',
    s.pacing === 'host' ? 'המנחה מקדם' : 'כל קבוצה בקצב שלה',
    `סדר: ${Object.fromEntries(TASK_ORDER_MODES)[s.taskOrder] || 'זהה לכולם'}`,
    s.scoring ? 'עם ניקוד' : 'בלי ניקוד',
    ...(s.secondChance ? ['הזדמנות שנייה'] : []),
    `גלריה ${s.galleryReveal === 'live' ? 'בזמן אמת' : 'נחשפת בסוף'}`,
  ].join(' | ');
  const arrowStyle = (disabled) => ({ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 });

  return (
    <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 16 }}>
        <div style={{ width: 130, flexShrink: 0, borderRadius: 10, overflow: 'hidden', aspectRatio: '1280 / 850', background: 'var(--surface-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>
          {quest.coverImageURL ? <img src={quest.coverImageURL} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <Icon name="photo" size={36} color="var(--text-dim, #B4B9DC)" />}
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ fontWeight: 800, fontSize: 22 }}>{quest.title}</div>
          <div className="dim" style={{ fontSize: 13, fontWeight: 600 }}>פעילות משימות וצילום · {info}</div>
          {incomplete.length > 0 && (
            <div style={{ ...warnChip, ...inl, alignSelf: 'flex-start', marginTop: 6 }} title={incomplete.map((x) => `משימה ${x.n}: ${problemsText(quest.tasks[x.n - 1], x.problems)}`).join('\n')}>
              <Icon name="warn" size={15} /> {incomplete.length === 1 ? 'משימה אחת חסרה' : `${incomplete.length} משימות חסרות`} נתונים (משימה {incomplete.map((x) => x.n).join(', ')})
            </div>
          )}
        </div>
        {onMoveUp && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, flexShrink: 0 }}>
            <button type="button" disabled={moveUpDisabled} onClick={onMoveUp} title="הזז למעלה" style={arrowStyle(moveUpDisabled)}><ChevronUpCircleIcon size={24} /></button>
            <button type="button" disabled={moveDownDisabled} onClick={onMoveDown} title="הזז למטה" style={arrowStyle(moveDownDisabled)}><ChevronDownCircleIcon size={24} /></button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary" onClick={onEditSettings} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SettingsIcon size={18} /> עריכת הגדרות</button>
        {onDuplicate && <DuplicateButton onDuplicate={onDuplicate} />}
        {onEditTasks && (
          <button type="button" className="btn btn-secondary" onClick={onEditTasks} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><EditIcon size={18} /> עריכת משימות</button>
        )}
        <button type="button" className="btn btn-secondary" disabled={!hasTasks} onClick={() => setPreview('desktop')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><EyeIcon size={19} /> תצוגה מקדימה</button>
        <button type="button" className="btn btn-secondary" disabled={!hasTasks} onClick={() => setPreview('phone')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="phone" /> תצוגה בנייד</button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!joinCode}
          onClick={() => { sessionStorage.setItem('quiz_admin_ok', '1'); navigate(`/gallery?pin=${joinCode}`); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <Icon name="image" /> הצג גלריה
        </button>
        {runLive ? (
          // A run is in progress (lobby or running): go straight back to its host screen, nothing reset.
          <button
            type="button"
            className="btn"
            onClick={() => { sessionStorage.setItem('quiz_admin_ok', '1'); navigate(`/quest-host?pin=${joinCode}`); }}
            style={{ boxShadow: '0 4px 12px rgba(142,45,226,0.5)', display: 'flex', alignItems: 'center', gap: 6, padding: '10px 22px' }}
          >
            <PlayIcon size={19} /> חזרה לפעילות הפעילה
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            disabled={!runnable || launching}
            onClick={handleLaunch}
            title={runnable ? '' : 'צריך לפחות קבוצה אחת ומשימה אחת'}
            style={{ boxShadow: '0 4px 12px rgba(142,45,226,0.5)', display: 'flex', alignItems: 'center', gap: 6, padding: '10px 22px' }}
          >
            {launching ? 'מפעיל...' : <><PlayIcon size={19} /> הפעל פעילות</>}
          </button>
        )}
      </div>

      {joinCode && (
        <JoinLinkPanel url={questJoinUrl(joinCode)} onReset={resetJoinCode} />
      )}

      {preview && <QuestPreviewModal quest={quest} phone={preview === 'phone'} onClose={() => setPreview(null)} />}
    </div>
  );
}
