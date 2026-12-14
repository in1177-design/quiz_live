// Admin-only product dashboard: version, backup/deploy age, code size, branches, build stages, to-do.
// Git numbers come from public/dashboard-metrics.json (node scripts/dashboard-metrics.mjs, run at every backup);
// the rest is in src/data/dashboardManual.js. Route: /#/dashboard
import { useCallback, useEffect, useState } from 'react';
import AccountGate from '../components/AccountGate.jsx';
import AppFrame from '../components/AppFrame.jsx';
import { Card, Section, Badge, Button, Icon, Notice, PageHeader, SegmentedProgress, ChipGroup } from '../ui';
import { isAdmin } from '../data/index.js';
import { APP_VERSION } from '../ui/AppShell.jsx';
import { TASKS, TASK_STATES, TRACKS, LABELS, HUB_URL } from '../data/dashboardTasks.js';
import { MANUAL, DASH_LOCAL_URL, DASH_PORT, isLocalHost } from '../data/dashboardManual.js';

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

// Work item card: title, one short line, small chips. Branch, doc link and threads open on click.
function TaskRow({ t, w }) {
  const warn = w && (w.uncommitted > 0 || w.unpushed > 0);
  return (
    <details className={`dash-card${warn ? ' has-warn' : ''}`} data-track={t.track}>
      <summary>
        <b className="dash-card__title">{t.title}</b>
        {t.what && <span className="dash-card__what">{t.what}</span>}
        <span className="dash-card__badges">
          <Badge tone={TASK_STATES[t.state]?.tone}>{LABELS.states[t.state]?.[0]}</Badge><span className="dash-en dash-card__en" dir="ltr">{LABELS.states[t.state]?.[1]}</span>
          <span className="dash-trk dash-trk--tag" data-track={t.track}>{LABELS.tracks[t.track]?.[0]} <bdi dir="ltr" className="dash-trk__en">{LABELS.tracks[t.track]?.[1]}</bdi></span>
          {w?.uncommitted > 0 && <Badge tone="warning">{w.uncommitted} לא נשמרו</Badge>}
          {w?.unpushed > 0 && <Badge tone="warning">{w.unpushed} לא נדחפו</Badge>}
          <span className="dim">{ago(w?.lastChange || t.updated) || ''}</span>
        </span>
      </summary>
      <div className="dash-card__more">
        {t.details && <div>{t.details}</div>}
        {t.doing && <div>{t.doing}</div>}
        {t.branch && <div className="dim">ענף {t.branch}{t.model ? ` · ${t.model}` : ''}</div>}
        {t.sessions?.length > 0 && <div className="dim">{t.sessions.length} שרשורים מקושרים · אחרון: {t.sessions.at(-1).title}</div>}
        {t.tab && <a href={`${HUB_URL}#${t.tab[1]}`} target="_blank" rel="noopener noreferrer"><Icon name="link" size={14} /> {t.tab[0]}</a>}
      </div>
    </details>
  );
}

function LiveWork({ list }) {
  const [showMerged, setShowMerged] = useState(false);
  const [group, setGroup] = useState('all');
  const [columns, setColumns] = useState(() => { try { return localStorage.getItem('dash-columns') === '1'; } catch { return false; } }); // default: plain card grid
  const [stateFilter, setStateFilter] = useState('');
  const pickColumns = (v) => { setColumns(v); try { localStorage.setItem('dash-columns', v ? '1' : '0'); } catch { /* private mode */ } };
  const ORDER = ['waiting', 'working', 'todo', 'review', 'done'];
  const open = TASKS.filter((t) => t.state !== 'done');
  const visible = TASKS.filter((t) => (group === 'all' || t.track === group) && (!stateFilter || t.state === stateFilter)).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const waiting = open.filter((t) => t.state === 'waiting').length;
  const byBranch = Object.fromEntries(list.map((w) => [w.branch, w]));
  const taken = new Set(open.map((t) => t.branch).filter(Boolean));
  const rest = list.filter((w) => !taken.has(w.branch)).map((w) => ({ ...w, kind: w.merged ? 'merged' : hoursSince(w.lastChange) > 72 ? 'old' : 'loose' }));
  const shown = rest.filter((w) => showMerged || w.kind !== 'merged');
  const KIND = { merged: ['מאוחד', 'success'], old: ['ישן', 'warning'], loose: ['בלי משימה', 'neutral'] };
  return (
    <>
      <Card className="dash-wide">
        <Section title={<>{L(LABELS.sections.tasks)} · {open.length} · {waiting} {LABELS.states.waiting[0]}</>}>
          <ChipGroup label="נתיב / Track" options={TRACKS.map(([k, v]) => [k, <span className="dash-trk" data-track={k}>{L(v)}<span className="dash-count">{TASKS.filter((t) => (k === 'all' || t.track === k) && (!stateFilter || t.state === stateFilter)).length}</span></span>])} value={group} onChange={(v) => setGroup(v || 'all')} />
          <ChipGroup label="מצב / Status" options={Object.entries(LABELS.states).map(([k, v]) => [k, <>{L(v)}<span className="dash-count">{TASKS.filter((t) => t.state === k && (group === 'all' || t.track === group)).length}</span></>])} value={stateFilter} onChange={setStateFilter} />
          <div className="dash-board__bar">
            <span className="dash-en">{L(columns ? LABELS.sections.board : LABELS.sections.tasks)}</span>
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
                    {items.length ? items.map((t) => <TaskRow key={t.id} t={t} w={t.branch ? byBranch[t.branch] : null} />) : <span className="dim">—</span>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dash-cards">{visible.map((t) => <TaskRow key={t.id} t={t} w={t.branch ? byBranch[t.branch] : null} />)}</div>
          )}
        </Section>
      </Card>
      <Card className="dash-wide">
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
      </Card>
    </>
  );
}

function Dashboard({ m, reload }) {
  const backupH = hoursSince(m.lastPush), deployH = hoursSince(MANUAL.lastDeploy), mergeH = hoursSince(m.mainLastCommit);
  const open = m.branches.filter((b) => !b.inUnified && b.name !== m.branch && b.aheadOfHead > 0); // not the checked-out branch, nothing already inside the unified branch
  const merged = m.branches.filter((b) => b.merged).length;
  // Alert cards: [number, title, quiet line, tone, optional expandable details]
  const alerts = [];
  if (m.aheadOfMain > 30) alerts.push([m.aheadOfMain, 'שינויים שלא ב-main', 'כל העבודה האחרונה קיימת רק בענף המאוחד.', 'danger']);
  if (open.length) alerts.push([open.length, 'ענפים שלא אוחדו', 'יש בהם שינויים שעדיין לא בענף המאוחד.', open.length > 3 ? 'danger' : 'warning', open.map((b) => `${b.name} (+${b.aheadOfHead})`)]);
  if (deployH > 72) alerts.push([Math.round(deployH / 24), 'ימים בלי העלאה', `העלאה אחרונה: ${MANUAL.lastDeploy}.`, deployH > 24 * 7 ? 'danger' : 'warning']);
  if (backupH > 24) alerts.push([Math.round(backupH), 'שעות מהגיבוי האחרון', 'הגיע הזמן לגבות.', backupH > 72 ? 'danger' : 'warning']);
  if (m.uncommitted > 0) alerts.push([m.uncommitted, 'קבצים שלא נשמרו', 'שינויים מקומיים בלבד, לא ב-Git.', m.uncommitted > 20 ? 'danger' : 'warning']);
  const budgetPct = MANUAL.spentUsd == null ? 0 : Math.min(100, (MANUAL.spentUsd / MANUAL.budgetUsd) * 100);
  const stageStates = MANUAL.stages.map(([, , p]) => (p >= 100 ? 'done' : p > 0 ? 'now' : 'todo'));
  const avg = Math.round(MANUAL.stages.reduce((s, x) => s + x[2], 0) / MANUAL.stages.length);
  const r = MANUAL.reuse;

  return (
    <div className="dash">
      <div className="dash-bar">
        <span className="dim">נתוני Git: {fmt(m.generatedAt)} · ענף {m.branch}</span>
        <Button variant="ghost" size="sm" onClick={reload}><Icon name="refresh" size={16} /> רענון</Button>
      </div>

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
        {Array.isArray(m.worktrees) && <LiveWork list={m.worktrees} />}
        <Card>
          <Section title="גרסה">
            <Fact label="בענף הנוכחי">{m.version}</Fact>
            <Fact label="חיה באתר (הערכה)">{MANUAL.liveVersion}</Fact>
            <Fact label="שינויים לפני main">{m.aheadOfMain}</Fact>
          </Section>
        </Card>
        <Card>
          <Section title="גיבוי והעלאה">
            <Fact label="גיבוי אחרון" badge={<Badge tone={tone(backupH, 24, 72)}>{ago(m.lastPush)}</Badge>}>{fmt(m.lastPush)}</Fact>
            <Fact label="העלאה לאתר (ידני)" badge={<Badge tone={tone(deployH, 72, 168)}>{ago(MANUAL.lastDeploy)}</Badge>}>{MANUAL.lastDeploy}</Fact>
            <Fact label="עדכון אחרון של main" badge={<Badge tone={tone(mergeH, 72, 168)}>{ago(m.mainLastCommit)}</Badge>}>{fmt(m.mainLastCommit)}</Fact>
          </Section>
        </Card>
        <Card>
          <Section title="קוד">
            <div className="dash-big">{m.lines.toLocaleString('he-IL')}</div>
            <div className="dim">שורות ב-{m.files} קבצים · {m.commitsTotal} שמירות</div>
            <Trend points={m.trend} />
          </Section>
        </Card>
        <Card>
          <Section title="ענפים">
            <SegmentedProgress states={m.branches.map((b) => (b.merged ? 'done' : b.aheadOfHead > 0 ? 'now' : 'todo'))} label="ענפים שאוחדו" />
            <Fact label="אוחדו לענף הנוכחי">{merged} מתוך {m.branches.length}</Fact>
            <Fact label="ממתינים לאיחוד">{open.length}</Fact>
            <Fact label="עצי עבודה פתוחים">{Array.isArray(m.worktrees) ? m.worktrees.length : m.worktrees}</Fact>
          </Section>
        </Card>
        <Card className="dash-wide">
          <Section title={`10 שלבי הבנייה · ממוצע ${avg}%`}>
            <div className="dash-stages">
              {MANUAL.stages.map(([n, name, p]) => (
                <div key={n} className="dash-stage">
                  <b>{n}</b><span>{name}</span>
                  <div className="dash-track"><i style={{ width: `${p}%`, background: p >= 70 ? 'var(--color-success)' : p >= 30 ? 'var(--color-accent)' : 'var(--color-warning)' }} /></div>
                  <span className="dim">{p}%</span>
                </div>
              ))}
            </div>
            <div className="dim" style={{ marginTop: 8 }}>האחוזים הם הערכה ידנית.</div>
          </Section>
        </Card>
        <Card>
          <Section title="כפילויות (הערכה)">
            <div className="dash-track dash-track--multi">
              <i style={{ width: `${r.shared}%`, background: 'var(--color-success)' }} /><i style={{ width: `${r.partial}%`, background: 'var(--color-warning)' }} /><i style={{ width: `${r.duplicate}%`, background: 'var(--color-danger)' }} />
            </div>
            <div className="dash-legend"><span style={{ '--c': 'var(--color-success)' }}>משותף {r.shared}%</span><span style={{ '--c': 'var(--color-warning)' }}>חלקי {r.partial}%</span><span style={{ '--c': 'var(--color-danger)' }}>כפול {r.duplicate}%</span></div>
          </Section>
        </Card>
        <Card>
          <Section title="עלות מול תקציב">
            <div className="dash-big">{MANUAL.spentUsd == null ? 'לא הוזן' : `$${MANUAL.spentUsd}`}<span className="dim"> / ${MANUAL.budgetUsd} לחודש</span></div>
            <div className="dash-track"><i style={{ width: `${budgetPct}%`, background: 'var(--color-accent)' }} /></div>
          </Section>
        </Card>
        <Card>
          <Section title="החלטות שמחכות לך">
            <ol className="dash-list">{MANUAL.decisions.map((d) => <li key={d}>{d}</li>)}</ol>
          </Section>
        </Card>
        <Card>
          <Section title="קישורים">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
              <a href="https://quiz.inithings.net" target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /> המוצר החי</a>
              <a href="https://claude.ai/artifact/SB2GVQJH1hLWFaW1mrdVwz" target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /> מסמך איפיון</a>
            </div>
          </Section>
        </Card>
        <Card className="dash-wide">
          <Section title="רשימת Todo"><Todo /></Section>
        </Card>
      </div>
    </div>
  );
}

function RemoteNotice() {
  return (
    <AccountGate badge={false}>
      <AppFrame title="לוח בקרה" crumbs={['ניהול מערכת', 'לוח בקרה']} width="full">
        <PageHeader title="לוח בקרה" subtitle="מצב הבנייה, גיבויים וגרסאות" />
        <Notice icon="info" tone="info">לוח הבקרה פועל רק על המחשב שלך, כי הוא מציג את מצב העבודה של עכשיו ולא את מה שהועלה לאתר.</Notice>
        <div style={{ display: 'flex', gap: 'var(--space-3, 12px)', alignItems: 'center', flexWrap: 'wrap', marginTop: 'var(--space-4, 16px)' }}>
          <Button onClick={() => window.open(DASH_LOCAL_URL, '_blank', 'noopener')}><Icon name="link" size={16} /> פתיחת לוח הבקרה במחשב</Button>
          <span className="dim">השרת המקומי חייב לרוץ: npx vite --port {DASH_PORT} בתיקיית העבודה של הדשבורד.</span>
        </div>
      </AppFrame>
    </AccountGate>
  );
}

export default function AdminDashboard() {
  if (!isLocalHost()) return <RemoteNotice />;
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
  useEffect(() => { load(); }, [load]);
  let content;
  if (state.loading) content = <div className="dim">טוען…</div>;
  else if (state.denied) content = <Notice icon="warn" tone="warning">מסך זה למנהלת המערכת בלבד.</Notice>;
  else if (state.error) content = <Notice icon="warn" tone="warning">אין קובץ נתונים. הריצו node scripts/dashboard-metrics.mjs.</Notice>;
  else content = <Dashboard m={state.m} reload={() => load(true)} />;
  return (
    <AccountGate badge={false}>
      <AppFrame title="לוח בקרה" crumbs={['ניהול מערכת', 'לוח בקרה']} width="full">
        <PageHeader title="לוח בקרה" subtitle="מצב הבנייה, גיבויים וגרסאות" />
        <Notice icon="info" tone="info"><b>הגרסה שאת רואה עכשיו: {APP_VERSION || 'לא ידועה'}</b> · חיה באתר: {MANUAL.liveVersion} (הערכה, האתר לא חושף גרסה)</Notice>
        {content}
      </AppFrame>
    </AccountGate>
  );
}
