// Admin-only product dashboard: version, backup/deploy age, code size, branches, build stages, to-do.
// Git numbers come from public/dashboard-metrics.json (node scripts/dashboard-metrics.mjs, run at every backup);
// the rest is in src/data/dashboardManual.js. Route: /#/dashboard
import { useCallback, useEffect, useState } from 'react';
import AccountGate from '../components/AccountGate.jsx';
import AppFrame from '../components/AppFrame.jsx';
import { Card, Section, Badge, Button, Icon, Notice, PageHeader, SegmentedProgress } from '../ui';
import { isAdmin } from '../data/index.js';
import { APP_VERSION } from '../ui/AppShell.jsx';
import { MANUAL, THREADS, DASH_LOCAL_URL, DASH_PORT, isLocalHost } from '../data/dashboardManual.js';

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

function LiveWork({ list }) {
  const active = list.filter((w) => w.uncommitted > 0 || hoursSince(w.lastChange) < 24);
  return (
    <Card className="dash-wide">
      <Section title={`בעבודה עכשיו · ${active.length} ענפים פעילים מתוך ${list.length}`}>
        <div className="dash-live" role="table" aria-label="עצי עבודה במחשב">
          <div className="dash-live__row dash-live__head" role="row">
            <span>ענף</span><span>שרשור</span><span>לא נשמר</span><span>לא נדחף</span><span>שינוי אחרון</span>
          </div>
          {list.map((w) => (
            <div key={w.path} className={`dash-live__row${active.includes(w) ? ' is-active' : ''}`} role="row" title={w.subject}>
              <span className="dash-live__branch">{w.branch}</span>
              <span>{THREADS[w.branch] || '—'}</span>
              <span><Badge tone={w.uncommitted > 0 ? 'warning' : 'neutral'}>{w.uncommitted}</Badge></span>
              <span><Badge tone={w.unpushed > 0 ? 'warning' : 'neutral'}>{w.unpushed}</Badge></span>
              <span>{ago(w.lastChange) || '—'}</span>
            </div>
          ))}
        </div>
      </Section>
    </Card>
  );
}

function Dashboard({ m, reload }) {
  const backupH = hoursSince(m.lastPush), deployH = hoursSince(MANUAL.lastDeploy), mergeH = hoursSince(m.mainLastCommit);
  const open = m.branches.filter((b) => !b.merged && b.aheadOfHead > 0 && b.name !== m.branch);
  const merged = m.branches.filter((b) => b.merged).length;
  const alerts = [];
  if (m.aheadOfMain > 30) alerts.push([`${m.aheadOfMain} שינויים עדיין לא ב-main.`, 'כל העבודה האחרונה קיימת רק בענף המאוחד.']);
  if (open.length) alerts.push([`${open.length} ענפים עם שינויים שלא אוחדו.`, open.map((b) => `${b.name} (+${b.aheadOfHead})`).join(', ')]);
  if (deployH > 72) alerts.push([`${Math.round(deployH / 24)} ימים בלי העלאה לאתר.`, `העלאה אחרונה: ${MANUAL.lastDeploy}.`]);
  if (backupH > 24) alerts.push(['עברו יותר מ-24 שעות מהגיבוי האחרון.', 'הגיע הזמן לגבות.']);
  if (m.uncommitted > 0) alerts.push([`${m.uncommitted} קבצים שלא נשמרו ב-Git.`, 'שינויים מקומיים בלבד.']);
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
        <Section title="דורש תשומת לב">
          <div className="dash-alerts">{alerts.map(([a, b]) => <Notice key={a} tone="warning"><b>{a}</b> {b}</Notice>)}</div>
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
