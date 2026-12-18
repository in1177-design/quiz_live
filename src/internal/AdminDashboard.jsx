// Admin-only product dashboard: version, backup/deploy age, code size, branches, build stages, to-do.
// Git numbers come from public/dashboard-metrics.json (node scripts/dashboard-metrics.mjs, run at every backup);
// the rest is in src/data/dashboardManual.js. Route: /#/dashboard
import { useCallback, useEffect, useReducer, useState } from 'react';
import AccountGate from '../components/AccountGate.jsx';
import AppFrame from '../components/AppFrame.jsx';
import { Card, Section, Badge, Button, Icon, Notice, PageHeader, SegmentedProgress, ChipGroup } from '../ui';
import { isAdmin } from '../data/index.js';
import { useAuthUser } from '../pages/auth/useAuthUser.js';
import { APP_VERSION } from '../ui/AppShell.jsx';
import { TASKS, TASK_STATES, TRACKS, LABELS, HUB_URL, PRIORITIES, PRIORITY_ORDER, SNAPSHOT_DATE, SNAPSHOT_COUNT, prioOf, progressOf, EPICS, epicTrack, loadOv, applyOv, moveCard, moveEpic, setManual, setOrder } from './data/dashboardTasks.js';
import branchSnap from './data/branchSnapshot.json';
import { MANUAL, THREADS, isLocalHost } from './data/dashboardManual.js';

// [hebrew, english] -> Hebrew label with the English term as a small dim LTR subtitle.
const L = ([he, en]) => <>{he} <bdi dir="ltr" className="dash-en">/ {en}</bdi></>;
const HOUR = 36e5;
const ago = (iso) => {
  if (!iso) return null;
  const h = (Date.now() - new Date(iso).getTime()) / HOUR;
  if (h < 1) return 'לפני דקות';
  if (h < 48) return `לפני ${Math.round(h)} שעות`;
  return `לפני ${Math.round(h / 24)} ימים`;
};
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const tone = (hours, warn, bad) => (hours == null ? 'neutral' : hours > bad ? 'danger' : hours > warn ? 'warning' : 'success');
const hoursSince = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / HOUR : null);

function Fact({ label, children, badge }) {
  return (
    <div className="dash-fact">
      <span>{label}</span>
      <span className="dash-fact__v"><b>{children}</b>{badge}</span>
    </div>
  );
}

function Trend({ points }) {
  if (!points?.length) return null;
  const W = 300, H = 90, max = Math.max(...points.map((p) => p.lines)), min = 0;
  const x = (i) => W - (i / Math.max(points.length - 1, 1)) * W; // RTL: time runs right to left
  const y = (v) => H - 6 - ((v - min) / (max - min || 1)) * (H - 16);
  const d = points.map((p, i) => `${x(i)},${y(p.lines)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="dash-trend" role="img" aria-label="מגמת שורות קוד לאורך זמן">
      <polyline points={d} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(points.length - 1)} cy={y(points.at(-1).lines)} r="4" fill="var(--color-accent)" stroke="var(--color-bg)" strokeWidth="2" />
      {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.lines)} r="8" fill="transparent"><title>{`${p.date}: ${p.lines.toLocaleString('he-IL')} שורות`}</title></circle>)}
    </svg>
  );
}

function Todo() {
  const KEY = 'dash-todo-done';
  const [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } });
  const flip = (id) => setDone((d) => { const n = { ...d, [id]: !d[id] }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ } return n; });
  return (
    <div className="dash-todo">
      {MANUAL.todo.map((t) => (
        <label key={t.id} className={done[t.id] ? 'is-done' : ''}>
          <input type="checkbox" checked={!!done[t.id]} onChange={() => flip(t.id)} />
          <span>{t.text}</span>
          <Badge tone={t.tag === 'דחוף' ? 'warning' : 'neutral'}>{t.tag}</Badge>
        </label>
      ))}
    </div>
  );
}

// Re-render when her arrangement (track moves, manual order) changes, after re-applying it to the cards.
function useArrangement() {
  const [, bump] = useReducer((n) => n + 1, 0);
  useEffect(() => { const h = () => { applyOv(); bump(); }; window.addEventListener('dash-ov', h); return () => window.removeEventListener('dash-ov', h); }, []);
  applyOv();
}

// Move between the three categories. Native select: works with keyboard and phones.
function TrackSelect({ value, onChange, label }) {
  return (
    <label className="dash-move">
      <span className="dim">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} onClick={(e) => e.stopPropagation()}>
        {TRACKS.filter(([k]) => k !== 'all').map(([k, v]) => <option key={k} value={k}>{v[0]} / {v[1]}</option>)}
      </select>
    </label>
  );
}

// Work item card: title, one short line, small chips. Branch, doc link and threads open on click.
function TaskRow({ t, w, next, dnd, compact }) {
  const warn = w && (w.uncommitted > 0 || w.unpushed > 0);
  const prog = progressOf(t);
  return (
    <details className={`dash-card${warn ? ' has-warn' : ''}${dnd ? ' is-draggable' : ''}`} data-track={t.track} {...dnd}>
      <summary>
        <b className="dash-card__title">{t.title}</b>
        {t.what && <span className="dash-card__what">{t.what}</span>}
        {prog && <span className="dash-prog"><span className="dash-prog__n">{prog[0]}/{prog[1]}</span><span className="dash-track"><i style={{ width: `${(prog[0] / prog[1]) * 100}%`, background: prog[0] === prog[1] ? 'var(--color-success)' : 'var(--color-accent)' }} /></span></span>}
        <span className="dash-card__badges">
          {next && !compact && <Badge tone="primary">הבא בתור</Badge>}
          {t.epic && !compact && <span className="dash-epic-tag">{EPICS.find((e) => e.id === t.epic)?.title}</span>}
          <span className="dash-prio" data-prio={prioOf(t)}>{LABELS.priority[prioOf(t)][0]} <bdi dir="ltr" className="dash-trk__en">{LABELS.priority[prioOf(t)][1]}</bdi></span>
          <Badge tone={TASK_STATES[t.state]?.tone}>{LABELS.states[t.state]?.[0]}</Badge>{!compact && <span className="dash-en dash-card__en" dir="ltr">{LABELS.states[t.state]?.[1]}</span>}
          {!compact && <span className="dash-trk dash-trk--tag" data-track={t.track}>{LABELS.tracks[t.track]?.[0]} <bdi dir="ltr" className="dash-trk__en">{LABELS.tracks[t.track]?.[1]}</bdi></span>}
          {w?.uncommitted > 0 && <Badge tone="warning">{w.uncommitted} לא נשמרו</Badge>}
          {w?.unpushed > 0 && <Badge tone="warning">{w.unpushed} לא נדחפו</Badge>}
          <span className="dim">{ago(w?.lastChange || t.updated) || ''}</span>
        </span>
      </summary>
      <div className="dash-card__more">
        {t.subtasks?.length > 0 && <ul className="dash-subs">{t.subtasks.map(([txt, done]) => <li key={txt} data-done={done}>{done ? <Icon name="checkCircle" size={16} /> : <span className="dash-dot" />} {txt}</li>)}</ul>}
        {t.details && <div>{t.details}</div>}
        <TrackSelect label="קטגוריה / Category" value={t.track} onChange={(v) => moveCard(t.id, v)} />
        {t.doing && <div>{t.doing}</div>}
        {t.branch && <div className="dim">ענף {t.branch}{t.model ? ` · ${t.model}` : ''}</div>}
        {t.sessions?.length > 0 && <div className="dim">{t.sessions.length} שרשורים מקושרים · אחרון: {t.sessions.at(-1).title}</div>}
        {t.tab && <a href={`${HUB_URL}#${t.tab[1]}`} target="_blank" rel="noopener noreferrer"><Icon name="link" size={14} /> {t.tab[0]}</a>}
      </div>
    </details>
  );
}

// Ordered view of the backlog: what waits for her, what is in progress, the queue grouped by epic, then folded-away later and done.
function Grouped({ items, byBranch, epics, epicStats, sort }) {
  const row = (t) => <TaskRow key={t.id} t={t} w={t.branch ? byBranch[t.branch] : null} compact />;
  const live = items.filter((t) => t.state !== 'done');
  const waiting = live.filter((t) => t.state === 'waiting').sort(sort);
  const working = live.filter((t) => t.state === 'working' || t.state === 'review').sort(sort);
  const rest = live.filter((t) => t.state === 'todo');
  const queue = rest.filter((t) => prioOf(t) !== 'later');
  const later = rest.filter((t) => prioOf(t) === 'later').sort(sort);
  const done = items.filter((t) => t.state === 'done');
  const groups = [...epics.map((e) => [e, queue.filter((t) => t.epic === e.id)]), [null, queue.filter((t) => !epics.some((e) => e.id === t.epic))]].filter(([, l]) => l.length);
  const Head = ({ children, n, tone }) => <h3 className="dash-group__head"><span>{children}</span> <Badge tone={tone || 'neutral'}>{n}</Badge></h3>;
  return (
    <div className="dash-groups">
      {waiting.length > 0 && <section className="dash-group"><Head n={waiting.length} tone="warning">מחכה לך <bdi dir="ltr" className="dash-en">/ Blocked on me</bdi></Head><div className="dash-cards">{waiting.map(row)}</div></section>}
      {working.length > 0 && <section className="dash-group"><Head n={working.length} tone="success">בעבודה עכשיו <bdi dir="ltr" className="dash-en">/ In progress</bdi></Head><div className="dash-cards">{working.map(row)}</div></section>}
      {groups.length > 0 && <section className="dash-group"><Head n={queue.length}>הבא בתור, לפי אפיק <bdi dir="ltr" className="dash-en">/ Up next, by epic</bdi></Head>
        {groups.map(([e, list]) => { const st = e ? epicStats(e) : null; return (
          <div key={e?.id || 'none'} className="dash-group__epic">
            <div className="dash-group__epichead"><b>{e ? e.title : 'בלי אפיק'}</b>{st && <span className="dim">{st[0]}/{st[1]}</span>}</div>
            <div className="dash-cards">{list.sort(sort).map(row)}</div>
          </div>
        ); })}
      </section>}
      {later.length > 0 && <details className="dash-group dash-group--fold"><summary><Head n={later.length}>אחר כך <bdi dir="ltr" className="dash-en">/ Later</bdi></Head></summary><div className="dash-cards">{later.map(row)}</div></details>}
      {done.length > 0 && <details className="dash-group dash-group--fold"><summary><Head n={done.length}>הושלם <bdi dir="ltr" className="dash-en">/ Done</bdi></Head></summary><div className="dash-cards">{done.map(row)}</div></details>}
    </div>
  );
}

// track: show only this track's items (each role tab passes its own); cleanup: show the branch-cleanup list (engineering tab).
function LiveWork({ list, track, cleanup }) {
  const [showMerged, setShowMerged] = useState(false);
  const [group, setGroup] = useState(track || 'all');
  const [columns, setColumns] = useState(() => { try { return localStorage.getItem('dash-columns') === '1'; } catch { return false; } }); // default: plain card grid
  const [stateFilter, setStateFilter] = useState('');
  const [prioFilter, setPrioFilter] = useState('');
  const [epicFilter, setEpicFilter] = useState('');
  const [dragId, setDragId] = useState(null);
  useArrangement();
  const ov = loadOv();
  const manual = !!ov.manual;
  const pickColumns = (v) => { setColumns(v); try { localStorage.setItem('dash-columns', v ? '1' : '0'); } catch { /* private mode */ } };
  const ORDER = ['waiting', 'working', 'todo', 'review', 'done'];
  // Done last; then now / next / later; inside a priority, items waiting for her come first.
  const byPriority = (a, b) => (a.state === 'done') - (b.state === 'done') || PRIORITY_ORDER.indexOf(prioOf(a)) - PRIORITY_ORDER.indexOf(prioOf(b)) || ORDER.indexOf(a.state) - ORDER.indexOf(b.state);
  // Her own order wins in manual mode; cards she has not placed yet follow in the normal order.
  const rank = (t) => { const i = (ov.order || []).indexOf(t.id); return i < 0 ? 1e6 : i; };
  const byManual = (a, b) => rank(a) - rank(b) || byPriority(a, b);
  const pool = track ? TASKS.filter((t) => t.track === track) : TASKS;
  const open = pool.filter((t) => t.state !== 'done');
  const visible = pool.filter((t) => (group === 'all' || t.track === group) && (!stateFilter || t.state === stateFilter) && (!prioFilter || prioOf(t) === prioFilter) && (!epicFilter || t.epic === epicFilter)).sort(manual ? byManual : byPriority);
  const reorder = (from, to) => {
    if (!from || from === to) return;
    const ids = visible.map((t) => t.id).filter((id) => id !== from);
    ids.splice(ids.indexOf(to), 0, from);
    setOrder(ids);
  };
  const dndOf = (t) => (manual && !columns ? { draggable: true, onDragStart: (e) => { e.dataTransfer.setData('text/plain', t.id); setDragId(t.id); }, onDragOver: (e) => e.preventDefault(), onDrop: (e) => { e.preventDefault(); reorder(dragId, t.id); setDragId(null); } } : undefined);
  const epics = EPICS.filter((e) => !track || epicTrack(e) === track);
  const epicStats = (e) => { const cards = TASKS.filter((t) => t.epic === e.id); const subs = cards.flatMap((t) => t.subtasks || []); return subs.length ? [subs.filter((s) => s[1]).length, subs.length] : [cards.filter((t) => t.state === 'done').length, cards.length]; };
  const waiting = open.filter((t) => t.state === 'waiting').length;
  const topId = [...open].sort(byPriority)[0]?.id;
  const byBranch = Object.fromEntries(list.map((w) => [w.branch, w]));
  const taken = new Set(open.map((t) => t.branch).filter(Boolean));
  const rest = list.filter((w) => !taken.has(w.branch)).map((w) => ({ ...w, kind: w.merged ? 'merged' : hoursSince(w.lastChange) > 72 ? 'old' : 'loose' }));
  const shown = rest.filter((w) => showMerged || w.kind !== 'merged');
  const KIND = { merged: ['מאוחד', 'success'], old: ['ישן', 'warning'], loose: ['בלי משימה', 'neutral'] };
  return (
    <>
      <Card className="dash-wide">
        <Section title={<>{L(LABELS.sections.tasks)} · {open.length} · {waiting} {LABELS.states.waiting[0]}</>}>
          {!track && <ChipGroup label="נתיב / Track" options={TRACKS.map(([k, v]) => [k, <span className="dash-trk" data-track={k}>{L(v)}<span className="dash-count">{TASKS.filter((t) => (k === 'all' || t.track === k) && (!stateFilter || t.state === stateFilter)).length}</span></span>])} value={group} onChange={(v) => setGroup(v || 'all')} />}
          {epics.length > 0 && (
            <div className="dash-epics" role="group" aria-label="אפיקים / Epics">
              <span className="ui-field__label">אפיקים / Epics</span>
              <div className="dash-epics__row">
                {epics.map((e) => { const st = epicStats(e); return (
                  <div key={e.id} className="dash-epic" data-on={epicFilter === e.id}>
                    <button type="button" className="dash-epic__main" onClick={() => setEpicFilter(epicFilter === e.id ? '' : e.id)} aria-pressed={epicFilter === e.id}>
                      <b>{e.title}</b> <bdi dir="ltr" className="dash-en">/ {e.en}</bdi>
                      <span className="dash-prog"><span className="dash-prog__n">{st[0]}/{st[1]}</span><span className="dash-track"><i style={{ width: `${st[1] ? (st[0] / st[1]) * 100 : 0}%`, background: 'var(--color-accent)' }} /></span></span>
                    </button>
                    <TrackSelect label="קטגוריה" value={epicTrack(e)} onChange={(v) => moveEpic(e.id, v)} />
                  </div>
                ); })}
              </div>
            </div>
          )}
          <ChipGroup label="עדיפות / Priority" options={PRIORITIES.map(([k, v]) => [k, <span className="dash-prio" data-prio={k}>{L(v)}<span className="dash-count">{pool.filter((t) => prioOf(t) === k && t.state !== 'done').length}</span></span>])} value={prioFilter} onChange={setPrioFilter} />
          <ChipGroup label="מצב / Status" options={Object.entries(LABELS.states).map(([k, v]) => [k, <>{L(v)}<span className="dash-count">{pool.filter((t) => t.state === k && (group === 'all' || t.track === group)).length}</span></>])} value={stateFilter} onChange={setStateFilter} />
          <div className="dash-board__bar">
            <span className="dash-en">{L(columns ? LABELS.sections.board : LABELS.sections.tasks)}</span>
            <label className="dash-clean__toggle"><input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} /> סידור ידני (גרירה) <bdi dir="ltr" className="dash-en">/ Drag to reorder</bdi></label>
            <label className="dash-clean__toggle"><input type="checkbox" checked={columns} onChange={(e) => pickColumns(e.target.checked)} /> הצגה בעמודות <bdi dir="ltr" className="dash-en">/ Kanban view</bdi></label>
          </div>
          {columns ? (
            <div className="dash-board">
              {['waiting', 'working', 'todo', 'review', 'done'].map((st) => {
                const items = visible.filter((t) => t.state === st);
                return (
                  <div key={st} className="dash-col">
                    <div className="dash-col__head">
                      <div><Badge tone={TASK_STATES[st].tone}>{LABELS.states[st][0]}</Badge><div className="dash-en dash-col__en" dir="ltr">{LABELS.states[st][1]}</div></div>
                      <span className="dim">{items.length}</span>
                    </div>
                    {items.length ? items.map((t) => <TaskRow key={t.id} t={t} w={t.branch ? byBranch[t.branch] : null} next={t.id === topId} />) : <span className="dim">—</span>}
                  </div>
                );
              })}
            </div>
          ) : !manual ? (
            <Grouped items={visible} byBranch={byBranch} epics={EPICS} epicStats={epicStats} sort={byPriority} />
          ) : (
            <div className="dash-cards">{visible.map((t) => <TaskRow key={t.id} t={t} w={t.branch ? byBranch[t.branch] : null} next={t.id === topId} dnd={dndOf(t)} />)}</div>
          )}
        </Section>
      </Card>
      {cleanup && <Card className="dash-wide">
        <details className="dash-clean">
          <summary>{L(LABELS.sections.cleanup)} · {rest.length} ענפים בלי משימה פתוחה</summary>
          <label className="dash-clean__toggle"><input type="checkbox" checked={showMerged} onChange={(e) => setShowMerged(e.target.checked)} /> הצגת ענפים שכבר אוחדו</label>
          <div className="dash-tasks">
            {shown.map((w) => (
              <div key={w.path} className="dash-task" title={w.subject}>
                <div className="dash-task__main"><b>{w.branch}</b><span className="dim">{w.subject}</span></div>
                <div className="dash-task__side">
                  <Badge tone={KIND[w.kind][1]}>{KIND[w.kind][0]}</Badge>
                  {w.uncommitted > 0 && <Badge tone="warning">{w.uncommitted} לא נשמרו</Badge>}
                  {w.unpushed > 0 && <Badge tone="warning">{w.unpushed} לא נדחפו</Badge>}
                  <span className="dim">{ago(w.lastChange) || '—'}</span>
                </div>
              </div>
            ))}
          </div>
        </details>
      </Card>}
    </>
  );
}

const ROLE_TABS = [
  ['product', ['מוצר', 'Product Manager']],
  ['eng', ['תשתית עבודה', 'Workflow & Tooling']],
  ['gtm', ['שיווק', 'Go-to-market lead']],
];
const PLACE = { live: ['חי באתר', 'success'], test: ['באתר הבדיקה', 'primary'], git: ['רק ב-Git', 'warning'] };

// One small stat tile used in the summary row.
function Stat({ n, label, tone }) {
  return <div className="dash-stat" data-tone={tone}><b>{n}</b><span>{label}</span></div>;
}

function ProductTab({ m, open, avg }) {
  const [openStage, setOpenStage] = useState(null);
  const r = MANUAL.reuse;
  const Q = MANUAL.quality;
  const last7 = Object.entries(m.commitsByDay || {}).filter(([d]) => Date.now() - new Date(d).getTime() < 7 * 24 * HOUR).reduce((s, [, n]) => s + n, 0);
  const doneItems = TASKS.filter((t) => t.track === 'product' && t.state === 'done').length;
  const prodItems = TASKS.filter((t) => t.track === 'product').length;
  const places = [
    ['חי באתר', 'success', MANUAL.liveVersion, MANUAL.liveUrl],
    ['באתר הבדיקה', 'primary', MANUAL.testVersion, MANUAL.testUrl],
    ['רק ב-Git (בענף הזה)', 'warning', m.version, null],
  ];
  return (
    <div className="dash-grid">
      <LiveWork list={Array.isArray(m.worktrees) ? m.worktrees : []} track="product" />
      <Card className="dash-wide">
        <Section title={<>איפה כל דבר נמצא <bdi dir="ltr" className="dash-en">/ Where each version runs</bdi></>}>
          <div className="dash-places">
            {places.map(([name, tn, ver, url]) => (
              <div key={name} className="dash-place">
                <Badge tone={tn}>{name}</Badge>
                <b>{ver}</b>
                {url && <a href={url} target="_blank" rel="noopener noreferrer"><Icon name="link" size={14} /> פתיחה</a>}
              </div>
            ))}
          </div>
          <div className="dash-ver">
            {MANUAL.versions.map(([v, where, what]) => (
              <div key={v} className="dash-ver__row"><b>{v}</b><Badge tone={PLACE[where][1]}>{PLACE[where][0]}</Badge><span>{what}</span></div>
            ))}
          </div>
          <div className="dim" style={{ marginTop: 8 }}>גרסה 0.3.19 היא גם הגרסה שבענף הזה. הרשימה נלקחה מיומן הגרסאות במסמך המוצר.</div>
        </Section>
      </Card>
      <Card className="dash-wide">
        <Section title={`10 שלבי הבנייה · ממוצע ${avg}%`}>
          <div className="dash-stages">
            {MANUAL.stages.map(([n, name, p]) => {
              const note = MANUAL.stageNotes[n];
              return (
                <div key={n} className="dash-stage-wrap">
                  <button type="button" className="dash-stage dash-stage--btn" onClick={() => setOpenStage(openStage === n ? null : n)} aria-expanded={openStage === n}>
                    <b>{n}</b><span>{name}</span>
                    <div className="dash-track"><i style={{ width: `${p}%`, background: p >= 70 ? 'var(--color-success)' : p >= 30 ? 'var(--color-accent)' : 'var(--color-warning)' }} /></div>
                    <span className="dim">{p}%</span>
                  </button>
                  {openStage === n && note && (
                    <div className="dash-stage__more">
                      <div><b>נעשה:</b> {note[0]}</div>
                      <div><b>חסר:</b> {note[1]}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="dim" style={{ marginTop: 8 }}>האחוזים וההסברים הם הערכה ידנית. לחצי על שלב כדי לראות מה נעשה ומה חסר.</div>
        </Section>
      </Card>
      <Card>
        <Section title={<>קוד <bdi dir="ltr" className="dash-en">/ Code size</bdi></>}>
          <div className="dash-big">{m.lines.toLocaleString('he-IL')}</div>
          <div className="dim">שורות ב-{m.files} קבצים · {m.commitsTotal} שמירות · {last7} שמירות בשבוע האחרון</div>
          <Trend points={m.trend} />
        </Section>
      </Card>
      <Card>
        <Section title={<>קוד כפול <bdi dir="ltr" className="dash-en">/ Duplication</bdi></>}>
          <div className="dash-track dash-track--multi">
            <i style={{ width: `${r.shared}%`, background: 'var(--color-success)' }} /><i style={{ width: `${r.partial}%`, background: 'var(--color-warning)' }} /><i style={{ width: `${r.duplicate}%`, background: 'var(--color-danger)' }} />
          </div>
          <div className="dash-legend"><span style={{ '--c': 'var(--color-success)' }}>משותף {r.shared}%</span><span style={{ '--c': 'var(--color-warning)' }}>חלקי {r.partial}%</span><span style={{ '--c': 'var(--color-danger)' }}>כפול {r.duplicate}%</span></div>
          <div className="dim" style={{ marginTop: 8 }}>הערכה, לא נמדדה מהקוד.</div>
        </Section>
      </Card>
      <Card className="dash-wide">
        <Section title={<>ענפים: מה צריך להתאחד <bdi dir="ltr" className="dash-en">/ Branches to merge</bdi></>}>
          <BranchMap />
          <div className="dim">{m.branches.length} ענפים בסך הכול · {m.branches.filter((b) => b.merged).length} כבר מאוחדים · {open.length} מחכים לאיחוד</div>
          {open.length ? (
            <div className="dash-tasks">
              {open.map((b) => (
                <div key={b.name} className="dash-task">
                  <div className="dash-task__main"><b>{b.name}</b><span className="dim">{THREADS[b.name] || 'ללא שרשור מוגדר'}</span></div>
                  <div className="dash-task__side"><Badge tone="warning">+{b.aheadOfHead} שמירות</Badge><span className="dim">מתאחד אל {m.branch}</span></div>
                </div>
              ))}
            </div>
          ) : <div className="dim">אין ענפים שמחכים לאיחוד.</div>}
        </Section>
      </Card>
      <Card>
        <Section title={<>החלטות שמחכות לך <bdi dir="ltr" className="dash-en">/ Open decisions</bdi></>}>
          <ol className="dash-list">{MANUAL.decisions.map((d) => <li key={d}>{d}</li>)}</ol>
        </Section>
      </Card>
      <Card>
        <Section title={<>התקדמות <bdi dir="ltr" className="dash-en">/ Progress</bdi></>}>
          <Fact label="פריטי מוצר שהושלמו">{doneItems} מתוך {prodItems}</Fact>
          <Fact label="התקדמות שלבי הבנייה">{avg}%</Fact>
          <Fact label="שמירות בשבוע האחרון">{last7}</Fact>
        </Section>
      </Card>
      <Card className="dash-wide">
        <Section title={<>איכות המוצר <bdi dir="ltr" className="dash-en">/ Product quality</bdi></>}>
          {[
            ['באגים פתוחים: חמורים', Q.bugs.high], ['באגים פתוחים: בינוניים', Q.bugs.medium], ['באגים פתוחים: קלים', Q.bugs.low],
            ['בדיקות אוטומטיות', Q.tests.auto], ['בדיקות ידניות', Q.tests.manual], ['בריאות האתר החי', Q.liveHealth],
            ['פרטיות: מה נשמר', Q.privacy.stored], ['פרטיות: מי רואה', Q.privacy.whoSees], ['פרטיות: כללים', Q.privacy.rules],
          ].map(([label, v]) => <Fact key={label} label={label} badge={v == null ? <Badge tone="warning">לא הוגדר</Badge> : null}>{v == null ? '—' : v}</Fact>)}
        </Section>
      </Card>
      <Card>
        <Section title="קישורים">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
            <a href={MANUAL.liveUrl} target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /> המוצר החי</a>
            <a href={MANUAL.testUrl} target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /> אתר הבדיקה</a>
            <a href={HUB_URL} target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /> מסמך איפיון</a>
          </div>
        </Section>
      </Card>
    </div>
  );
}

function EngTab({ m, open, alerts, backupH, deployH, mergeH, budgetPct }) {
  const merged = m.branches.filter((b) => b.merged).length;
  return (
    <>
      {alerts.length > 0 && (
        <Section title={L(LABELS.sections.alerts)}>
          <div className="dash-alerts">{alerts.map(([n, title, line, tn, more]) => (
            <Card key={title} className="dash-alert">
              <Icon name="warn" size={20} color={tn === 'danger' ? 'var(--color-danger)' : 'var(--color-warning)'} />
              <div className="dash-alert__body">
                <span className="dash-alert__n">{n}</span>
                <b>{title}</b>
                <span className="dim">{line}</span>
                {more && <details><summary>הצגת הרשימה</summary><ul>{more.map((x) => <li key={x}>{x}</li>)}</ul></details>}
              </div>
            </Card>
          ))}</div>
        </Section>
      )}
      <div className="dash-grid">
        <LiveWork list={Array.isArray(m.worktrees) ? m.worktrees : []} track="build" cleanup />
        <Card>
          <Section title="גיבוי והעלאה">
            <Fact label="גיבוי אחרון" badge={<Badge tone={tone(backupH, 24, 72)}>{ago(m.lastPush)}</Badge>}>{fmt(m.lastPush)}</Fact>
            <Fact label="העלאה לאתר (ידני)" badge={<Badge tone={tone(deployH, 72, 168)}>{ago(MANUAL.lastDeploy)}</Badge>}>{MANUAL.lastDeploy}</Fact>
            <Fact label="עדכון אחרון של main" badge={<Badge tone={tone(mergeH, 72, 168)}>{ago(m.mainLastCommit)}</Badge>}>{fmt(m.mainLastCommit)}</Fact>
          </Section>
        </Card>
        <Card>
          <Section title="ענפים">
            <SegmentedProgress states={m.branches.map((b) => (b.merged ? 'done' : b.aheadOfHead > 0 ? 'now' : 'todo'))} label="ענפים שאוחדו" />
            <Fact label="אוחדו לענף הנוכחי">{merged} מתוך {m.branches.length}</Fact>
            <Fact label="ממתינים לאיחוד">{open.length}</Fact>
            <Fact label="עצי עבודה פתוחים">{Array.isArray(m.worktrees) ? m.worktrees.length : m.worktrees}</Fact>
            <Fact label="שינויים לפני main">{m.aheadOfMain}</Fact>
          </Section>
        </Card>
       <Card>
          <Section title="עלות מול תקציב">
            <div className="dash-big">{MANUAL.spentUsd == null ? 'לא הוזן' : `$${MANUAL.spentUsd}`}<span className="dim"> / ${MANUAL.budgetUsd} לחודש</span></div>
            <div className="dash-track"><i style={{ width: `${budgetPct}%`, background: 'var(--color-accent)' }} /></div>
          </Section>
        </Card>
        <Card className="dash-wide">
          <Section title="רשימת Todo"><Todo /></Section>
        </Card>
      </div>
    </>
  );
}

function GtmTab({ m }) {
  const G = [['שם למוצר', MANUAL.gtm.name], ['אתר שיווקי', MANUAL.gtm.marketingSite], ['לקוחות ראשונים', MANUAL.gtm.firstCustomers], ['מתחרים', MANUAL.gtm.competitors]];
  return (
    <div className="dash-grid">
      <LiveWork list={Array.isArray(m.worktrees) ? m.worktrees : []} track="strategy" />
      <Card className="dash-wide">
        <Section title={<>מצב השיווק <bdi dir="ltr" className="dash-en">/ Go-to-market status</bdi></>}>
          {G.map(([label, v]) => <Fact key={label} label={label} badge={v ? null : <Badge tone="warning">לא הוגדר</Badge>}>{v || '—'}</Fact>)}
        </Section>
      </Card>
    </div>
  );
}

function Dashboard({ m, reload }) {
  useArrangement();
  const [tab, setTab] = useState(() => { try { return localStorage.getItem('dash-tab') || 'product'; } catch { return 'product'; } });
  const pickTab = (v) => { if (!v) return; setTab(v); try { localStorage.setItem('dash-tab', v); } catch { /* private mode */ } };
  const backupH = hoursSince(m.lastPush), deployH = hoursSince(MANUAL.lastDeploy), mergeH = hoursSince(m.mainLastCommit);
  const open = m.branches.filter((b) => !b.inUnified && b.name !== m.branch && b.aheadOfHead > 0); // not the checked-out branch, nothing already inside the unified branch
  // Alert cards: [number, title, quiet line, tone, optional expandable details]
  const alerts = [];
  if (m.aheadOfMain > 30) alerts.push([m.aheadOfMain, 'שינויים שלא ב-main', 'כל העבודה האחרונה קיימת רק בענף המאוחד.', 'danger']);
  if (open.length) alerts.push([open.length, 'ענפים שלא אוחדו', 'יש בהם שינויים שעדיין לא בענף המאוחד.', open.length > 3 ? 'danger' : 'warning', open.map((b) => `${b.name} (+${b.aheadOfHead})`)]);
  if (deployH > 72) alerts.push([Math.round(deployH / 24), 'ימים בלי העלאה', `העלאה אחרונה: ${MANUAL.lastDeploy}.`, deployH > 24 * 7 ? 'danger' : 'warning']);
  if (backupH > 24) alerts.push([Math.round(backupH), 'שעות מהגיבוי האחרון', 'הגיע הזמן לגבות.', backupH > 72 ? 'danger' : 'warning']);
  if (m.uncommitted > 0) alerts.push([m.uncommitted, 'קבצים שלא נשמרו', 'שינויים מקומיים בלבד, לא ב-Git.', m.uncommitted > 20 ? 'danger' : 'warning']);
  const budgetPct = MANUAL.spentUsd == null ? 0 : Math.min(100, (MANUAL.spentUsd / MANUAL.budgetUsd) * 100);
  const avg = Math.round(MANUAL.stages.reduce((s, x) => s + x[2], 0) / MANUAL.stages.length);
  const waiting = TASKS.filter((t) => t.state === 'waiting').length;
  const working = TASKS.filter((t) => t.state === 'working').length;
  const waitingBy = (k) => TASKS.filter((t) => t.state === 'waiting' && t.track === k).length;
  const tabCount = { product: waitingBy('product'), eng: waitingBy('build'), gtm: waitingBy('strategy') };

  return (
    <div className="dash">
      <div className="dash-bar">
        <span className="dim">נתוני Git: {fmt(m.generatedAt)} · ענף {m.branch}</span>
        <Button variant="ghost" size="sm" onClick={reload}><Icon name="refresh" size={16} /> רענון</Button>
      </div>
      <div className="dash-stats">
        <Stat n={waiting} label={<>{LABELS.states.waiting[0]} <bdi dir="ltr" className="dash-en">/ Blocked on me</bdi></>} tone={waiting ? 'warning' : 'success'} />
        <Stat n={working} label={<>{LABELS.states.working[0]} <bdi dir="ltr" className="dash-en">/ In progress</bdi></>} />
        <Stat n={m.uncommitted} label={<>לא נשמרו ב-Git <bdi dir="ltr" className="dash-en">/ Unsaved</bdi></>} tone={m.uncommitted ? 'warning' : 'success'} />
        <Stat n={Math.round(deployH / 24)} label={<>ימים מההעלאה האחרונה <bdi dir="ltr" className="dash-en">/ Days since deploy</bdi></>} tone={tone(deployH, 72, 168)} />
      </div>
      <ChipGroup label="תפקיד / Role" options={ROLE_TABS.map(([k, v]) => [k, <>{L(v)}{tabCount[k] > 0 && <span className="dash-count">{tabCount[k]}</span>}</>])} value={tab} onChange={pickTab} />
      {tab === 'product' && <ProductTab m={m} open={open} avg={avg} />}
      {tab === 'eng' && <EngTab m={m} open={open} alerts={alerts} backupH={backupH} deployH={deployH} mergeH={mergeH} budgetPct={budgetPct} />}
      {tab === 'gtm' && <GtmTab m={m} />}
    </div>
  );
}

// Notice shown above the backlog: where the cards come from and that nobody can write back from here.
function SnapshotNotice() {
  const [y, mo, d] = String(SNAPSHOT_DATE).split('-');
  return <Notice icon="info" tone="info"><b>צילום מצב של הבקלוג בנושן, מתאריך {d}.{mo}.{y}</b> · {SNAPSHOT_COUNT} כרטיסים · לקריאה בלבד. הצילום מתעדכן כשמבקשים עדכון.</Notice>;
}

// Branch map: one collapsible section. The data is a snapshot (git cannot be read online), so it shows its date.
function BranchMap() {
  const b = branchSnap;
  const n = b.numbers;
  const [y, mo, d] = b.date.split('-');
  const tiles = [
    [n.live, <>ענפים חיים <bdi dir="ltr" className="dash-en">/ Live branches</bdi></>, n.live > b.target ? 'warning' : 'success'],
    [b.target, <>יעד <bdi dir="ltr" className="dash-en">/ Target</bdi></>, undefined],
    [n.archiveInMain, <>ענפי ארכיון שכבר ב-main <bdi dir="ltr" className="dash-en">/ Archived</bdi></>, 'success'],
    [n.worktreeFolders, <>תיקיות עבודה, {n.worktreeValid} תקינות <bdi dir="ltr" className="dash-en">/ Worktree folders</bdi></>, 'warning'],
  ];
  return (
    <details className="dash-clean dash-bmap">
      <summary>מפת ענפים <bdi dir="ltr" className="dash-en">/ Branch map</bdi> · {n.live} ענפים חיים מול יעד {b.target}</summary>
      <div className="dim">צילום מצב מתאריך {d}.{mo}.{y} (origin/main {b.originMain}). אי אפשר לקרוא git באתר, ולכן הצילום מתעדכן כשמבקשים עדכון.</div>
      <div className="dash-stats">{tiles.map(([v, label, tone], i) => <Stat key={i} n={v} label={label} tone={tone} />)}</div>
      <div className="dash-tasks">
        {b.branches.map((x) => (
          <div key={x.name} className="dash-task">
            <div className="dash-task__main"><b>{x.name}</b><span className="dim">{x.where} · {x.at} · {x.note}</span></div>
            <div className="dash-task__side"><Badge tone={x.tone}>{x.action}</Badge></div>
          </div>
        ))}
      </div>
      <h4 className="dash-bmap__h">מה אומת <bdi dir="ltr" className="dash-en">/ Verified</bdi></h4>
      <ul className="dash-bmap__list">{b.verified.map((t) => <li key={t}>{t}</li>)}</ul>
      <h4 className="dash-bmap__h">הדרך ל-{b.target} ענפים <bdi dir="ltr" className="dash-en">/ Path to {b.target}</bdi></h4>
      <ol className="dash-bmap__list">{b.path.map((t) => <li key={t}>{t}</li>)}</ol>
      <Notice icon="info" tone="info"><b>מצב סופי:</b> {b.final}</Notice>
    </details>
  );
}

// Online (no local server): only the Notion backlog snapshot. Git, backup and build numbers exist only on her computer.
function OnlineDashboard() {
  const [user] = useAuthUser();
  const [ok, setOk] = useState(null);
  useEffect(() => { if (user && !user.anonymous) isAdmin().then((a) => setOk(!!a), () => setOk(false)); }, [user?.uid]);
  const waiting = TASKS.filter((t) => t.state === 'waiting').length;
  const working = TASKS.filter((t) => t.state === 'working').length;
  let content;
  if (ok === null) content = <div className="dim">טוען…</div>;
  else if (!ok) content = <Notice icon="warn" tone="warning">מסך זה למנהלת המערכת בלבד.</Notice>;
  else content = (
    <div className="dash">
      <SnapshotNotice />
      <div className="dash-stats">
        <Stat n={waiting} label={<>{LABELS.states.waiting[0]} <bdi dir="ltr" className="dash-en">/ Blocked on me</bdi></>} tone={waiting ? 'warning' : 'success'} />
        <Stat n={working} label={<>{LABELS.states.working[0]} <bdi dir="ltr" className="dash-en">/ In progress</bdi></>} />
      </div>
      <LiveWork list={[]} />
      <Card className="dash-wide"><BranchMap /></Card>
      <Notice icon="info" tone="info">נתוני Git, גיבויים וגרסאות מוצגים רק בלוח הבקרה שרץ על המחשב שלך.</Notice>
    </div>
  );
  return (
    <AccountGate badge={false}>
      <AppFrame title="לוח בקרה" crumbs={['ניהול מערכת', 'לוח בקרה']} width="full">
        <PageHeader title="לוח בקרה" subtitle="הבקלוג של המוצר, צילום מצב מנושן" />
        <SnapshotNotice />
        {content}
      </AppFrame>
    </AccountGate>
  );
}

export default function AdminDashboard() {
  if (!isLocalHost()) return <OnlineDashboard />;
  const [user] = useAuthUser();
  const [state, setState] = useState({ loading: true });
  const load = useCallback(async (fresh) => {
    try {
      if (!(await isAdmin())) return setState({ denied: true });
      if (fresh) { try { await fetch('/__dash-refresh'); } catch { /* not the dev server */ } }
      const res = await fetch(`./dashboard-metrics.json?t=${Date.now()}`);
      if (!res.ok) throw new Error(res.status);
      setState({ m: await res.json() });
    } catch { setState({ error: true }); }
  }, []);
  // Wait for the signed-in user: checking the admin flag before sign-in finishes wrongly showed "admins only".
  useEffect(() => { if (user && !user.anonymous) load(); }, [load, user?.uid]);
  let content;
  if (state.loading) content = <div className="dim">טוען…</div>;
  else if (state.denied) content = <Notice icon="warn" tone="warning">מסך זה למנהלת המערכת בלבד.</Notice>;
  else if (state.error) content = <Notice icon="warn" tone="warning">אין קובץ נתונים. הריצו node scripts/dashboard-metrics.mjs.</Notice>;
  else content = <Dashboard m={state.m} reload={() => load(true)} />;
  return (
    <AccountGate badge={false}>
      <AppFrame title="לוח בקרה" crumbs={['ניהול מערכת', 'לוח בקרה']} width="full">
        <PageHeader title="לוח בקרה" subtitle="מצב הבנייה, גיבויים וגרסאות" />
        <Notice icon="info" tone="info"><b>הגרסה שאת רואה עכשיו: {APP_VERSION || 'לא ידועה'}</b> · חיה באתר: {MANUAL.liveVersion} (האתר לא חושף מספר גרסה)</Notice>
        {content}
      </AppFrame>
    </AccountGate>
  );
}
