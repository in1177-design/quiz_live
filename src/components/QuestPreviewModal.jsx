import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './icons.jsx';
import { questSettings, normalizeTask } from '../utils/questRun.js';
import { TaskScreen } from '../pages/QuestPlay.jsx';
import { Icon } from './QuestIcons.jsx';

// Read-only walk-through of what a player sees in a quest: team pick, each task (before and after
// sending), and the end screen. Writes nothing. `phone` wraps it in a phone-sized frame.

function TeamStep({ quest }) {
  const s = questSettings(quest);
  const groups = quest.groups || [];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center' }}>
      {quest.coverImageURL && <img src={quest.coverImageURL} alt="" style={{ width: '100%', aspectRatio: '1280 / 850', objectFit: 'cover', borderRadius: 14, display: 'block' }} />}
      <div className="title" style={{ fontSize: 22 }}>{quest.title}</div>
      {s.groupAssignment === 'auto' ? (
        <>
          <div className="dim">המערכת תשבץ אותך לקבוצה</div>
          <div className="btn" style={{ textAlign: 'center' }}>הצטרפות</div>
        </>
      ) : (
        <>
          <div className="dim">בחרו את הקבוצה שלכם</div>
          {groups.map((g) => (
            <div key={g.id} className="btn" style={{ background: g.color, boxShadow: 'none', textAlign: 'center' }}>{g.name}</div>
          ))}
        </>
      )}
    </div>
  );
}

const PHONE_W = 390;
const PHONE_H = 844;

// A live phone preview of one task, small enough for a side panel (the task editor). Clicks work
// as for a player; nothing is saved. Re-renders as the task is edited; `resetKey` restarts it.
export function TaskLivePreview({ quest, task, index = 0, total = 1, width = 300, resetKey = '' }) {
  const s = questSettings(quest);
  const groups = quest.groups?.length ? quest.groups : [{ id: 'g1', name: 'קבוצה', color: '#FFD84D' }];
  const group = groups[0];
  const t = normalizeTask(task);
  const [progress, setProgress] = useState({});
  useEffect(() => { setProgress({}); }, [resetKey]);
  const identity = { pin: 'preview', playerId: 'preview', name: 'נועה', groupId: group.id };
  const run = {
    quest: { ...quest, settings: s, groups, tasks: [t] },
    status: 'running',
    hostIndex: 0,
    players: { preview: { name: identity.name, groupId: group.id } },
    progress: { [group.id]: progress },
  };
  const sandbox = {
    submit: (stageId, part, data) => setProgress((p) => {
      if (p[t.id]?.s?.[stageId]?.[part]) return p;
      const cur = p[t.id] || {};
      return { ...p, [t.id]: { ...cur, s: { ...(cur.s || {}), [stageId]: { ...(cur.s?.[stageId] || {}), [part]: data } } } };
    }),
  };
  const scale = (width - 16) / PHONE_W;
  return (
    <div style={{ width, height: (PHONE_H * scale) + 16, flexShrink: 0 }}>
      <div style={{ width: PHONE_W, height: PHONE_H, borderRadius: 44, border: '8px solid #050408', background: '#0B0F2B', overflowY: 'auto', transform: `scale(${scale})`, transformOrigin: 'top right', scrollbarWidth: 'none' }}>
        <TaskScreen key={`${t.id}_${resetKey}`} run={run} identity={identity} task={t} index={index} total={total} group={group} sandbox={sandbox} embedded onNext={() => {}} />
      </div>
    </div>
  );
}

// onlyTaskIndex: preview just that one task (its stages), e.g. from a task card in the editor.
export default function QuestPreviewModal({ quest, phone, onClose, onlyTaskIndex = null }) {
  const tasks = (quest.tasks || []).map(normalizeTask);
  const s = questSettings(quest);
  const groups = quest.groups?.length ? quest.groups : [{ id: 'g1', name: 'קבוצה', color: '#FFD84D' }];
  const group = groups[0];
  // Steps: team pick; one per task (played through on its own screen); then the end screen.
  const steps = onlyTaskIndex != null && tasks[onlyTaskIndex]
    ? [{ kind: 'task', i: onlyTaskIndex }]
    : [{ kind: 'team' }, ...tasks.map((t, i) => ({ kind: 'task', i })), { kind: 'end' }];
  const [step, setStep] = useState(0);
  const cur = steps[Math.min(step, steps.length - 1)];
  // Demo results of this preview, shaped like a live run's progress: {taskId: {s: {stageId: {part: data}}}}.
  const [progress, setProgress] = useState({});
  const [resetKey, setResetKey] = useState(0);
  const fitScale = () => Math.min(1, (window.innerHeight - 170) / (PHONE_H + 20), (window.innerWidth - 40) / (PHONE_W + 20));
  const [phoneScale, setPhoneScale] = useState(fitScale);
  useEffect(() => {
    const onResize = () => setPhoneScale(fitScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    function onKey(e) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') setStep((x) => Math.min(x + 1, steps.length - 1));
      if (e.key === 'ArrowRight') setStep((x) => Math.max(x - 1, 0));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [steps.length, onClose]);

  const identity = { pin: 'preview', playerId: 'preview', name: 'נועה', groupId: group.id };
  const run = {
    quest: { ...quest, settings: s, groups, tasks },
    status: 'running',
    hostIndex: cur.kind === 'task' ? cur.i : 0,
    players: { preview: { name: identity.name, groupId: group.id } },
    progress: { [group.id]: progress },
  };
  const sandbox = {
    submit: (stageId, part, data) => {
      const taskId = tasks[cur.i]?.id;
      setProgress((p) => {
        if (p[taskId]?.s?.[stageId]?.[part]) return p; // first one wins, as in a live run
        const t = p[taskId] || {};
        return { ...p, [taskId]: { ...t, s: { ...(t.s || {}), [stageId]: { ...(t.s?.[stageId] || {}), [part]: data } } } };
      });
    },
  };
  function restartTask() {
    const taskId = tasks[cur.i]?.id;
    setProgress((p) => { const n = { ...p }; delete n[taskId]; return n; });
    setResetKey((k) => k + 1);
  }

  const box = (children) => <div style={{ padding: '28px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>;
  const body = cur.kind === 'team' ? box(<TeamStep quest={quest} />)
    : cur.kind === 'end' ? box(
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="title" style={{ fontSize: 24 }}>סיימתם את כל המשימות!</div>
        <div className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name="image" /> {s.galleryReveal === 'live' ? 'לגלריה' : 'התמונות שלנו'}</div>
      </div>,
    )
      : (
        <TaskScreen
          key={`${tasks[cur.i].id}_${resetKey}`}
          run={run} identity={identity} task={tasks[cur.i]} index={cur.i} total={tasks.length} group={group}
          sandbox={sandbox} embedded
          onNext={() => setStep((x) => Math.min(x + 1, steps.length - 1))}
        />
      );

  // Phone view: a real phone screen (390×844 CSS px, like an iPhone 14), scaled down as a whole to
  // fit the window, so it shows exactly what fits on a phone instead of a squashed, scrolling box.
  const frame = phone ? (
    <div style={{ width: (PHONE_W + 20) * phoneScale, height: (PHONE_H + 20) * phoneScale, flexShrink: 0 }}>
      <div style={{ width: PHONE_W, height: PHONE_H, borderRadius: 44, border: '10px solid #111', background: '#0B0F2B', overflowY: 'auto', boxShadow: 'var(--shadow)', transform: `scale(${phoneScale})`, transformOrigin: 'top left', scrollbarWidth: 'none' }}>
        {body}
      </div>
    </div>
  ) : (
    <div style={{ width: '100%', maxWidth: 520, height: 760, maxHeight: '75vh', borderRadius: 16, background: '#0B0F2B', overflowY: 'auto', boxShadow: 'var(--shadow)' }}>{body}</div>
  );

  const label = cur.kind === 'team' ? 'בחירת קבוצה' : cur.kind === 'end' ? 'סיום' : `משימה ${cur.i + 1} מתוך ${tasks.length}`;

  // Portal to <body>: the admin card has a backdrop/transform that would otherwise trap position:fixed.
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(5,7,20,0.9)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'white', flexWrap: 'wrap', justifyContent: 'center' }}>
        <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name={phone ? 'phone' : 'eye'} /> {phone ? 'תצוגה בנייד' : 'תצוגה מקדימה'} · {label}</span>
        {cur.kind === 'task' && <button type="button" className="btn btn-secondary" onClick={restartTask} style={{ padding: '6px 12px', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name="refresh" size={15} /> מההתחלה</button>}
        <button type="button" onClick={onClose} title="סגירה" style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 10, width: 36, height: 36, cursor: 'pointer', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CloseIcon size={18} /></button>
      </div>
      {frame}
      <div className="dim" style={{ fontSize: 14, color: '#cfd3f0' }}>אפשר ללחוץ בתוך המסך כמו משתתף. שום דבר לא נשמר.</div>
      {steps.length > 1 && (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => setStep((x) => x - 1)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name="chevronRight" /> הקודם</button>
          <span className="dim" dir="ltr">{step + 1} / {steps.length}</span>
          <button type="button" className="btn" disabled={step >= steps.length - 1} onClick={() => setStep((x) => x + 1)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>הבא <Icon name="chevronLeft" /></button>
        </div>
      )}
    </div>,
    document.body,
  );
}