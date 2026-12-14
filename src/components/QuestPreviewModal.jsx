import { useEffect, useState } from 'react';
import { questSettings, normalizeTask } from '../utils/questRun.js';
import { TaskScreen } from '../pages/QuestPlay.jsx';
import { Button, PreviewFrame, PhoneFrame } from '../ui';

// Read-only walk-through of what a player sees in a quest: team pick, each task (before and after
// sending), and the end screen. Writes nothing.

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

// A live phone preview of one task, small enough for a side panel (the task editor). Clicks work
// as for a player; nothing is saved. Re-renders as the task is edited; `resetKey` restarts it.
export function TaskLivePreview({ quest, task, index = 0, total = 1, width = 300, resetKey = '' }) {
  const s = questSettings(quest);
  const groups = quest.groups?.length ? quest.groups : [{ id: 'g1', name: 'קבוצה', color: 'var(--color-primary)' }];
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
  return (
    <PhoneFrame width={width}>
      <TaskScreen key={`${t.id}_${resetKey}`} run={run} identity={identity} task={t} index={index} total={total} group={group} sandbox={sandbox} embedded onNext={() => {}} />
    </PhoneFrame>
  );
}

// The quest preview while building it, in the shared preview window (PreviewFrame): team pick,
// each task (played through on the real player screen), then the end screen.
// phone: open in the phone view. onlyTaskIndex: preview just that one task, e.g. from a task card.
export default function QuestPreviewModal({ quest, phone, onClose, onlyTaskIndex = null }) {
  const tasks = (quest.tasks || []).map(normalizeTask);
  const s = questSettings(quest);
  const groups = quest.groups?.length ? quest.groups : [{ id: 'g1', name: 'קבוצה', color: 'var(--color-primary)' }];
  const group = groups[0];
  const steps = onlyTaskIndex != null && tasks[onlyTaskIndex]
    ? [{ kind: 'task', i: onlyTaskIndex }]
    : [{ kind: 'team' }, ...tasks.map((t, i) => ({ kind: 'task', i })), { kind: 'end' }];
  const [step, setStep] = useState(0);
  const [view, setView] = useState(phone ? 'phone' : 'big');
  const cur = steps[Math.min(step, steps.length - 1)];
  // Demo results of this preview, shaped like a live run's progress: {taskId: {s: {stageId: {part: data}}}}.
  const [progress, setProgress] = useState({});
  const [resetKey, setResetKey] = useState(0);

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
  const go = (d) => setStep((x) => Math.min(Math.max(x + d, 0), steps.length - 1));

  const box = (children) => <div style={{ padding: 'var(--space-6) var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>{children}</div>;
  const body = cur.kind === 'team' ? box(<TeamStep quest={quest} />)
    : cur.kind === 'end' ? box(
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <div className="title" style={{ fontSize: 'var(--fs-2xl)' }}>סיימתם את כל המשימות!</div>
        <Button variant="secondary" icon="image">{s.galleryReveal === 'live' ? 'לגלריה' : 'התמונות שלנו'}</Button>
      </div>,
    )
      : (
        <TaskScreen
          key={`${tasks[cur.i].id}_${resetKey}`}
          run={run} identity={identity} task={tasks[cur.i]} index={cur.i} total={tasks.length} group={group}
          sandbox={sandbox} embedded
          onNext={() => go(1)}
        />
      );

  const position = cur.kind === 'team' ? 'בחירת קבוצה' : cur.kind === 'end' ? 'סיום' : `משימה ${cur.i + 1} מתוך ${tasks.length}`;
  const multi = steps.length > 1;
  return (
    <PreviewFrame
      position={position} view={view} onViewChange={setView} onClose={onClose}
      onPrev={multi ? () => go(-1) : undefined} onNext={multi ? () => go(1) : undefined}
      canPrev={step > 0} canNext={step < steps.length - 1}
      actions={cur.kind === 'task' && <Button size="sm" variant="secondary" icon="refresh" onClick={restartTask}>מההתחלה</Button>}
      note="אפשר ללחוץ בתוך המסך כמו משתתף. שום דבר לא נשמר."
    >
      {view === 'phone'
        ? <PhoneFrame>{body}</PhoneFrame>
        : <div style={{ width: '100%', maxWidth: 520, borderRadius: 'var(--radius-md)', background: 'var(--color-bg-raised)', boxShadow: 'var(--shadow-lg)' }}>{body}</div>}
    </PreviewFrame>
  );
}
