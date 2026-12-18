// Living style guide: every token and shared component, rendered from the real code.
// Route: /#/style (behind the admin password). If something looks wrong here, fix it in
// src/styles/tokens.css or src/ui/*, never on a single screen.
// Two systems (game / admin) have separate token sets; the toggle shows one or both.
import { Component, useEffect, useRef, useState } from 'react';
import AccountGate from '../components/AccountGate.jsx';
import AppFrame from '../components/AppFrame.jsx';
import { Icon, ICONS, Button, IconButton, Toggle, Switch, Input, TextArea, Card, Section, Badge, Modal, AnswerTile, Menu, MoveButtons, ChoiceList, Medal, Podium, Leaderboard, FinalResults, AppShell, SegmentedProgress, ListRow, RowList, LiveBanner, SHELL_ZONES, SHELL_BREAKPOINTS, SHELL_GRID, SHELL_GRID_RULES, Grid, Col, PageHeader, Notice } from '../ui';
import { TaskCardDemo } from '../pages/QuestEditor.jsx';
import ShellSample from '../pages/ShellSample.jsx';
import TokenPanel, { useTokenOverrides } from './TokenPanel.jsx';

const COLORS = [
  ['רקע ומשטחים', ['--color-bg', '--color-bg-raised', '--color-track', '--color-surface', '--color-surface-strong', '--color-border', '--color-border-strong']],
  ['שדות', ['--color-input-bg', '--color-input-border']],
  ['טקסט', ['--color-text', '--color-text-dim', '--color-text-faint']],
  ['הדגשה', ['--color-primary', '--color-primary-hover', '--color-on-primary', '--color-accent', '--color-on-accent']],
  ['מצבים', ['--color-success', '--color-warning', '--color-danger']],
];
const GAME_ONLY_COLORS = [
  ['תשובות', ['--answer-1', '--answer-2', '--answer-3', '--answer-4', '--on-answer']],
  ['מדליות', ['--medal-gold', '--medal-silver', '--medal-bronze']],
];
const TYPE = [['--fs-display', 'כותרת ענק'], ['--fs-3xl', 'כותרת מסך'], ['--fs-2xl', 'כותרת משימה'], ['--fs-xl', 'כותרת חלון'], ['--fs-lg', 'טקסט כפתור במשחק'], ['--fs-md', 'טקסט רגיל'], ['--fs-sm', 'תווית'], ['--fs-xs', 'הערה קטנה']];
const SPACE = ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6', '--space-8', '--space-10'];
const RADII = ['--radius-xs', '--radius-sm', '--radius-md', '--radius-lg', '--radius-pill'];
const SHADOWS = ['--shadow-sm', '--shadow-lg', '--focus-ring'];

import { mono, grid, row } from './styleguide/shared.js';

// Reads a token's computed value from the element it sits in (so it reflects the wrapper's system).
function useCssVar(name) {
  const ref = useRef(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (!ref.current) return;
    const v = getComputedStyle(ref.current).getPropertyValue(name).trim();
    setValue((prev) => (prev === v ? prev : v));
  });
  return [ref, value];
}
function VarValue({ name, prefix }) {
  const [ref, value] = useCssVar(name);
  return <span ref={ref} style={mono}>{prefix ? `${prefix} · ` : ''}{value}</span>;
}

// Categories, one shown at a time. They are the second level of the "מדריך סגנון" item in the app side nav (AppFrame sub).
const NAV = [
  ['overview', 'סקירה', 'book'], ['colors', 'צבעים', 'palette'], ['type', 'טיפוגרפיה', 'type'],
  ['space', 'ריווח', 'spacing'], ['radius', 'עיגול פינות', 'corners'], ['shadows', 'צללים', 'copy'],
  ['components', 'רכיבים', 'box'], ['shell', 'מעטפת', 'grid'], ['icons', 'אייקונים', 'shapes'],
];

function Block({ title, note, children }) {
  return (
    <section style={{ marginBottom: 'var(--space-10)' }}>
      <h2 style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--fs-2xl)', fontWeight: 'var(--fw-black)' }}>{title}</h2>
      {note && <p style={{ margin: '0 0 var(--space-4)', color: 'var(--color-text-dim)', maxWidth: 680 }}>{note}</p>}
      {children}
    </section>
  );
}

function Sub({ title, note, children }) {
  return (
    <div style={{ marginBottom: 'var(--space-8)' }}>
      <h3 style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--fs-xl)', fontWeight: 'var(--fw-black)' }}>{title}</h3>
      {note && <p style={{ margin: '0 0 var(--space-4)', color: 'var(--color-text-dim)', maxWidth: 680 }}>{note}</p>}
      {children}
    </div>
  );
}

// Renders children(system) in a wrapper carrying that system's theme class.
// View "all" shows both side by side in labelled columns.
const SYSTEMS = [['game', 'משחק'], ['admin', 'ניהול']];
function Themed({ view, only, children }) {
  // A component that exists in one system only is always shown, whatever the toggle says. Both systems are stacked, one under the other.
  const list = only ? SYSTEMS.filter(([s]) => s === only) : (view === 'all' ? SYSTEMS : SYSTEMS.filter(([s]) => s === view));
  const both = list.length > 1;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 'var(--space-6)', alignItems: 'start' }}>
      {list.map(([s, name]) => (
        <div key={s} className={`theme-${s}`} style={{ minWidth: 0, color: 'var(--color-text)', ...(both ? { background: 'var(--color-bg)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-4)' } : null) }}>
          {both && <div style={{ marginBottom: 'var(--space-4)' }}><Badge tone="primary">{name}</Badge></div>}
          {children(s)}
        </div>
      ))}
    </div>
  );
}

// The shell zones: one table (src/ui/shellZones.js) + a live frame with the zones overlay.
function ShellBlock() {
  const [mode, setMode] = useState('creator');
  const [map, setMap] = useState(true);
  const [size, setSize] = useState(1100);
  const game = mode === 'game';
  const nav = { items: [{ id: 'games', label: 'המשחקים שלי', icon: 'grid', children: [{ id: 'all', label: 'הכול', count: 3 }, { id: 'draft', label: 'טיוטות', count: 1 }] }, { id: 'events', label: 'אירועים', icon: 'calendar' }, { id: 'account', label: 'חשבון', icon: 'user' }], footer: [{ id: 'users', label: 'ניהול משתמשים', icon: 'shield', badge: 'מנהלת' }], current: 'games', sub: true, subCurrent: 'all' };
  return (
    <Block title="מעטפת האפליקציה" note="12 אזורים קבועים, כל אחד רכיב משותף עם כללים. משנים אזור ברכיב או בטוקנים שלו, אף פעם לא במסך בודד. הרשימה נמצאת בקובץ אחד (src/ui/shellZones.js) ומשותפת לקוד, למדריך הזה ולסקיצה.">
      <div style={{ ...row, marginBottom: 'var(--space-4)' }}>
        <Toggle label="עולם" value={mode} onChange={setMode} options={[['creator', 'ניהול'], ['game', 'משחק']]} />
        <Toggle label="רוחב" value={size} onChange={setSize} options={[[340, '340'], [390, '390'], [800, '800 טאבלט'], [1100, '1100'], [1400, '1400']]} />
        <Toggle label="אזורים" value={map ? 'on' : 'off'} onChange={(v) => setMap(v === 'on')} options={[['on', 'מוצגים'], ['off', 'מוסתרים']]} />
        <Button variant="secondary" icon="external" onClick={() => window.open(`#/shell-preview?mode=${mode}&zones=${map ? 1 : 0}&w=full`, 'shell-preview', `popup=yes,left=0,top=0,width=${window.screen.availWidth},height=${window.screen.availHeight}`)}>פתיחה בחלון נפרד</Button>
      </div>
      <div style={{ width: size, maxWidth: '100%', height: 560, border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: 'var(--space-6)' }} >
        <div style={{ height: '100%' }}>
          <ShellSample mode={mode} zones={map} />
        </div>
      </div>
      <h3 style={{ margin: '0 0 var(--space-2)' }}>רשת: עמודות, ריווח ושוליים לפי רוחב</h3>
      <div style={{ overflowX: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-3)' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 480, fontSize: 'var(--fs-sm)' }}>
          <thead><tr>{['רוחב', 'עמודות', 'ריווח בין עמודות', 'שוליים'].map((h) => <th key={h} style={{ textAlign: 'start', padding: '10px 14px', background: 'var(--color-surface)', color: 'var(--color-text-dim)' }}>{h}</th>)}</tr></thead>
          <tbody>{SHELL_GRID.map((g) => (
            <tr key={g.range} style={{ borderTop: '1px solid var(--color-border)' }}>
              <td style={{ padding: '8px 14px' }}>{g.range}</td><td style={{ padding: '8px 14px' }}>{g.cols}</td>
              <td style={{ padding: '8px 14px' }}>{g.gutter}</td><td style={{ padding: '8px 14px' }}>{g.margin}</td>
            </tr>))}</tbody>
        </table>
      </div>
      <ol style={{ margin: '0 0 var(--space-6)', paddingInlineStart: 'var(--space-6)', display: 'grid', gap: 'var(--space-2)', maxWidth: 760 }}>
        {SHELL_GRID_RULES.map((r) => <li key={r}>{r}</li>)}
      </ol>
      <h3 style={{ margin: '0 0 var(--space-2)' }}>רספונסיביות: כל רוחב, לא רק שניים</h3>
      <div style={{ ...row, marginBottom: 'var(--space-4)', flexDirection: 'column', alignItems: 'stretch' }}>
        {SHELL_BREAKPOINTS.map((b) => (
          <div key={b.name} style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'baseline' }}>
            <Badge>{b.from}{b.to ? `–${b.to}` : '+'}</Badge><b>{b.name}</b><span className="dim">{b.rule}</span>
          </div>
        ))}
      </div>
      <div style={{ overflowX: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 720, fontSize: 'var(--fs-sm)' }}>
          <thead><tr>{['#', 'אזור', 'רכיב', 'איפה', 'כלל'].map((h) => <th key={h} style={{ textAlign: 'start', padding: '10px 14px', background: 'var(--color-surface)', color: 'var(--color-text-dim)' }}>{h}</th>)}</tr></thead>
          <tbody>
            {SHELL_ZONES.map((z) => (
              <tr key={z.id} style={{ borderTop: '1px solid var(--color-border)', verticalAlign: 'top' }}>
                <td style={{ padding: '10px 14px' }}><Badge tone="primary">{z.n}</Badge></td>
                <td style={{ padding: '10px 14px', fontWeight: 'var(--fw-bold)', whiteSpace: 'nowrap' }}>{z.name}</td>
                <td style={{ padding: '10px 14px', ...mono }}>{z.component}</td>
                <td style={{ padding: '10px 14px' }}>{z.where}</td>
                <td style={{ padding: '10px 14px' }}>{z.rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

function Swatch({ name }) {
  const [ref, value] = useCssVar(name);
  return (
    <div>
      <div ref={ref} style={{ height: 64, borderRadius: 'var(--radius-sm)', background: `var(${name})`, border: '1px solid var(--color-border)' }} />
      <div style={{ ...mono, marginTop: 6, color: 'var(--color-text)' }}>{name}</div>
      <div style={mono}>{value}</div>
    </div>
  );
}

function ColorsBody({ system }) {
  const groups = system === 'game' ? [...COLORS, ...GAME_ONLY_COLORS] : [...COLORS, ['אותיות תשובה', ['--answer-1', '--answer-2', '--answer-3', '--answer-4']]];
  return groups.map(([group, names]) => (
    <div key={group} style={{ marginBottom: 'var(--space-5)' }}>
      <div style={{ fontWeight: 'var(--fw-bold)', marginBottom: 'var(--space-2)' }}>{group}</div>
      <div style={grid(120)}>{names.map((n) => <Swatch key={n} name={n} />)}</div>
    </div>
  ));
}

function TypeBody() {
  return (
    <Card>
      {TYPE.map(([v, label]) => (
        <div key={v} style={{ ...row, justifyContent: 'space-between', padding: 'var(--space-2) 0', borderBottom: '1px solid var(--color-border)' }}>
          <span style={{ fontSize: `var(${v})`, fontWeight: 'var(--fw-black)', lineHeight: 'var(--lh-tight)' }}>{label}</span>
          <span style={{ ...row, gap: 'var(--space-2)' }}><span style={mono}>{v}</span><VarValue name={v} /></span>
        </div>
      ))}
    </Card>
  );
}

function SpaceBody() {
  return (
    <div style={{ ...row, alignItems: 'flex-end' }}>
      {SPACE.map((v) => (
        <div key={v} style={{ textAlign: 'center' }}>
          <div style={{ width: `var(${v})`, height: `var(${v})`, background: 'var(--color-primary)', borderRadius: 2, margin: '0 auto' }} />
          <div><VarValue name={v} prefix={v.replace('--space-', '')} /></div>
        </div>
      ))}
    </div>
  );
}

function RadiusBody() {
  return (
    <div style={row}>
      {RADII.map((v) => (
        <div key={v} style={{ textAlign: 'center' }}>
          <div style={{ width: 88, height: 56, borderRadius: `var(${v})`, background: 'var(--color-surface-strong)', border: '1px solid var(--color-border)' }} />
          <div style={mono}>{v}</div>
          <VarValue name={v} />
        </div>
      ))}
    </div>
  );
}

function ShadowsBody() {
  return (
    <div style={{ ...row, gap: 'var(--space-6)' }}>
      {SHADOWS.map((n) => (
        <div key={n} style={{ textAlign: 'center' }}>
          <div style={{ width: 120, height: 80, borderRadius: 'var(--radius-md)', background: 'var(--color-bg-raised)', boxShadow: `var(${n})`, marginBottom: 'var(--space-3)' }} />
          <div style={mono}>{n}</div>
        </div>
      ))}
    </div>
  );
}

// Component pages in "רכיבים". Data-driven: a large component gets its own file ./styleguide/<name>.page.jsx (default export: a page or an array of pages
// { id, order, label, icon, only: 'game' | 'admin' (omit = both), note (rules), use (import/usage), render(system, s) }); it is collected automatically and gets a nav item and an index card.
// Small components are listed in INLINE_PAGES below.
// Pages that stay in this file: the small components. Large ones live in ./styleguide/*.page.jsx and are collected automatically.
const INLINE_PAGES = [
  {
    id: "buttons", label: "כפתורים", icon: "play",
    note: "ראשי (צהוב) פעם אחת במסך. משני לפעולות נוספות, שקוף לפעולות קטנות, אדום למחיקה.",
    use: "Button, IconButton",
    render: (system, s) => { const game = system === 'game'; return (
      <>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={row}>
        <Button icon="play">התחלה</Button>
        <Button variant="secondary" icon="eye">תצוגה מקדימה</Button>
        <Button variant="ghost" icon="edit">עריכה</Button>
        <Button variant="danger" icon="trash">מחיקה</Button>
        <Button disabled>לא זמין</Button>
      </div>
      <div style={row}>
        <Button size="sm" icon="plus">הוספה</Button>
        <Button size="sm" variant="secondary" icon="copy">העתקה</Button>
        <Button size="sm" variant="ghost">ביטול</Button>
        <IconButton icon="settings" label="הגדרות" />
        <IconButton icon="share" label="שיתוף" variant="secondary" />
        <IconButton icon="close" label="סגירה" size="sm" />
      </div>
      <div style={{ maxWidth: 360 }}><Button block iconEnd="chevronLeft">הבא</Button></div>
    </div>
      </>
    ); },
  },
  {
    id: "fields", label: "בחירה ושדות", icon: "edit",
    note: "",
    use: "Toggle, Switch, Input, TextArea",
    render: (system, s) => { const game = system === 'game'; return (
      <>
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <Toggle label="קצב" value={s.seg} onChange={s.setSeg} options={[['host', 'המנחה מקדם'], ['self', 'כל קבוצה בקצב שלה']]} />
      <Switch label="טיימר לשאלה" checked={s.sw} onChange={s.setSw} />
      <Input label="שם הקבוצה" placeholder="למשל: הנשרים" hint="עד 20 תווים" />
      <Input label="קוד משחק" defaultValue="12" error="הקוד לא נמצא" />
      <TextArea label="תיאור המשימה" placeholder="מה הקבוצה צריכה לעשות?" />
    </Card>
      </>
    ); },
  },
  {
    id: "cards", label: "כרטיסים ותגיות", icon: "copy",
    note: "אסור כרטיס בתוך כרטיס. מחלקים כרטיס עם Section.",
    use: "Card, Section, Badge",
    render: (system, s) => { const game = system === 'game'; return (
      <>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <Card>
        <Section title="פרטי המשחק"><div>חידון כיתתי · 12 שאלות</div></Section>
        <Section title="קבוצות"><div style={row}><Badge>5 קבוצות</Badge><Badge tone="primary">פעיל</Badge></div></Section>
      </Card>
      <Card>
        <div style={{ ...row, marginBottom: game ? 'var(--space-3)' : 0 }}>
          <Badge tone="success"><Icon name="check" size={12} /> נענתה</Badge>
          <Badge tone="warning"><Icon name="timer" size={12} /> ממתינה</Badge>
          <Badge tone="danger"><Icon name="x" size={12} /> חסרה תמונה</Badge>
        </div>
      </Card>
    </div>
      </>
    ); },
  },
  {
    id: "answers", label: "תשובות", icon: "question", only: "game",
    note: "ארבעה צבעי פסטל קבועים לפי מיקום. טקסט כהה תמיד. תשובה שלא נבחרה נעמעמת.",
    use: "AnswerTile",
    render: (system, s) => { const game = system === 'game'; return (
      <>
      <div style={{ ...grid(180), maxWidth: 620 }}>
        {['מאדים', 'נוגה', 'צדק', 'שבתאי'].map((t, i) => (
          <AnswerTile key={t} index={i} selected={s.picked === i} muted={s.picked !== null && s.picked !== i && i === 3} onClick={() => s.setPicked(i)}>
            <span style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(11,15,43,0.15)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--fs-sm)' }}>{i + 1}</span>
            {t}
          </AnswerTile>
        ))}
      </div>
      </>
    ); },
  },
];
// One list for the nav and the index: inline pages first by their position, file pages by their `order`.
const FILE_PAGES = Object.values(import.meta.glob('./styleguide/*.page.jsx', { eager: true })).flatMap((m) => [].concat(m.default));
const COMPONENT_PAGES = [...INLINE_PAGES.map((p, i) => ({ order: (i + 1) * 10, ...p })), ...FILE_PAGES.map((p) => ({ order: 1000, ...p }))].sort((x, y) => x.order - y.order);

function ComponentsIndex({ view, open }) {
  return (
    <Block title="רכיבים" note="דף לכל רכיב: תצוגה חיה, וריאציות, כללים ושימוש. הרשימה נטענת מ־COMPONENT_PAGES, אז רכיב חדש מקבל דף אוטומטית.">
      <div style={grid(260)}>
        {COMPONENT_PAGES.map((c) => (
          <button key={c.id} type="button" onClick={() => open('c:' + c.id)} style={{ all: 'unset', cursor: 'pointer', display: 'block' }}>
            <Card>
              <div style={{ ...row, justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <Icon name={c.icon} size={24} color="var(--color-primary)" />
                <Badge tone={c.only ? 'accent' : 'primary'}>{c.only === 'game' ? 'משחק' : c.only === 'admin' ? 'ניהול' : 'שתיהן'}</Badge>
              </div>
              <div style={{ fontWeight: 'var(--fw-black)', fontSize: 'var(--fs-xl)', marginBottom: 'var(--space-1)' }}>{c.label}</div>
              <div style={{ color: 'var(--color-text-dim)' }}>{c.note || c.use}</div>
            </Card>
          </button>
        ))}
      </div>
    </Block>
  );
}

function ComponentPage({ page, view, s }) {
  return (
    <Block title={page.label} note={page.note}>
      {page.use && <div style={{ ...mono, direction: 'rtl', unicodeBidi: 'plaintext', marginBottom: 'var(--space-5)' }}>{page.use}</div>}
      <Themed view={view} only={page.only}>{(sys) => page.render(sys, s)}</Themed>
    </Block>
  );
}

function Guide() {
  const [view, setView] = useState('all');
  // #/style?p=c:challenge-editor opens a page directly.
  const [active, setActive] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] || '').get('p') || 'overview');
  const pick = (id) => { setActive(id); document.querySelector('.sh-scroll')?.scrollTo({ top: 0 }); };
  const inComponents = active === 'components' || active.startsWith('c:');
  const compItems = COMPONENT_PAGES.map((c) => ({ id: 'c:' + c.id, label: c.label, icon: c.icon, depth: 1 }));
  const items = NAV.flatMap(([id, label, icon]) => [{ id, label, icon, open: id === 'components' && active.startsWith('c:') }, ...(id === 'components' && inComponents ? compItems : [])]);
  const sub = { parent: 'style', items, current: active, onSelect: pick };
  const page = COMPONENT_PAGES.find((c) => 'c:' + c.id === active);
  const [seg, setSeg] = useState('host');
  const [sw, setSw] = useState(true);
  const [picked, setPicked] = useState(1);
  const [modal, setModal] = useState(null);
  const [overrides, setOverrides] = useTokenOverrides();
  const [opts, setOpts] = useState(['ישראל ורבקה זיו', 'ורה וחיים ויצמן', 'חנה ואמנון כדורי', 'משפחת קלור']);
  const [correct, setCorrect] = useState(2);
  const s = { seg, setSeg, sw, setSw, picked, setPicked, modal, setModal, opts, setOpts, correct, setCorrect };

  return (
    <AppFrame title="מדריך סגנון" crumbs={page ? ['מדריך סגנון', 'רכיבים', page.label] : ['מדריך סגנון', NAV.find(([id]) => id === active)[1]]} sub={sub} width="full">
    <div className="theme-game" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)', alignItems: 'flex-start' }}>
      <div style={{ flex: '1 1 560px', minWidth: 0 }}>
        <header style={{ ...row, justifyContent: 'space-between', marginBottom: 'var(--space-8)' }}>
          <div>
            <a href="#/admin" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8, color: 'var(--color-primary)', fontWeight: 'var(--fw-bold)', textDecoration: 'none' }}>
              <Icon name="arrowRight" size={16} color="var(--color-primary)" /> חזרה למערכת
            </a>
            <h1 style={{ margin: 0, fontSize: 'var(--fs-3xl)', fontWeight: 'var(--fw-black)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Icon name="palette" size={30} color="var(--color-primary)" /> מדריך סגנון
            </h1>
            <div style={{ color: 'var(--color-text-dim)', marginTop: 4 }}>כל הצבעים, הגדלים והרכיבים. למערכת המשחק ולמערכת הניהול יש הגדרות נפרדות.</div>
          </div>
          <Toggle label="מערכת" value={view} onChange={setView} options={[['game', 'משחק'], ['admin', 'ניהול'], ['all', 'הכל']]} />
        </header>

        {active === 'overview' && (
          <Block title="סקירה" note="מדריך חי: הכול מצויר מהקוד האמיתי, כך שמה שרואים כאן הוא מה שיש באפליקציה.">
            <div style={grid(280)}>
              {[
                ['palette', 'tokens.css', 'קובץ אחד עם שמות משתנים אחידים: משותף (ריווח, צללים, גופנים), מערכת משחק ומערכת ניהול. לכל מערכת ערכים משלה לצבעים, כתב, פינות וגדלי רכיבים.'],
                ['settings', 'ערכת הרכיבים src/ui', 'כפתורים, שדות, כרטיסים, תגיות, חלונות ותשובות. מסכים מורכבים רק מהם, והם נראים נכון בשתי המערכות בלי שינוי.'],
                ['shapes', 'אייקונים', "סט אחד של קווים (Lucide) דרך <Icon name> בלבד. בלי אימוג'י. כדי להוסיף אייקון מוסיפים אותו ל־Icon.jsx."],
                ['users', 'משחק מול ניהול', 'משחק: גדול ובולט לטלפון של ילד, עם צבעי תשובות ומדליות. ניהול: צפוף ורגוע למסך של מנחה. המתג למעלה מציג אחת, או את שתיהן זו לצד זו.'],
              ].map(([icon, t, d]) => (
                <Card key={t}>
                  <Icon name={icon} size={24} color="var(--color-primary)" />
                  <div style={{ fontWeight: 'var(--fw-black)', fontSize: 'var(--fs-xl)', margin: 'var(--space-2) 0' }}>{t}</div>
                  <div style={{ color: 'var(--color-text-dim)' }}>{d}</div>
                </Card>
              ))}
            </div>
          </Block>
        )}

        {active === 'colors' && (
          <Block title="צבעים" note="צהוב = הפעולה הראשית בלבד. צבעי תשובות ומדליות קיימים רק במערכת המשחק. על צבעי תשובות תמיד טקסט כהה.">
            <Themed view={view}>{(sys) => <ColorsBody system={sys} />}</Themed>
          </Block>
        )}

        {active === 'type' && (
          <Block title="טיפוגרפיה" note="גופן Assistant. משקל 800 לכותרות ולכפתורי משחק, 600 לתוויות.">
            <Themed view={view}>{() => <TypeBody />}</Themed>
          </Block>
        )}

        {active === 'space' && (
          <Block title="ריווח" note="סולם של 4 פיקסלים, משותף לשתי המערכות. אין מספרים חופשיים: רק ערכים מהסולם.">
            <Themed view={view}>{() => <SpaceBody />}</Themed>
          </Block>
        )}

        {active === 'radius' && (
          <Block title="עיגול פינות" note="חמישה ערכים. pill לכפתורים ותגיות עגולים.">
            <Themed view={view}>{() => <RadiusBody />}</Themed>
          </Block>
        )}

        {active === 'shadows' && (
          <Block title="צללים" note="משותפים לשתי המערכות. צל קטן לכרטיסים מורמים, צל גדול לחלונות, טבעת מיקוד לשדה פעיל.">
            <Themed view={view}>{() => <ShadowsBody />}</Themed>
          </Block>
        )}

        {active === 'components' && <ComponentsIndex view={view} open={pick} />}
        {page && <ComponentPage page={page} view={view} s={s} />}

        {active === 'shell' && <ShellBlock />}

        {active === 'icons' && (
          <Block title="אייקונים" note="סט אחד (Lucide, קו), משותף. רק דרך <Icon name>. בלי אימוג'י. בעברית 'הבא' מצביע שמאלה.">
            <div style={grid(104)}>
              {Object.keys(ICONS).map((n) => (
                <div key={n} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 'var(--space-3)', borderRadius: 'var(--radius-sm)', background: 'var(--color-surface)' }}>
                  <Icon name={n} size={24} />
                  <span style={mono}>{n}</span>
                </div>
              ))}
            </div>
          </Block>
        )}
      </div>
      <div style={{ flex: '0 1 340px', minWidth: 'min(100%, 300px)' }}><TokenPanel overrides={overrides} setOverrides={setOverrides} view={view} /></div>
    </div>
    </AppFrame>
  );
}

// Shows a crash as readable text instead of a white screen.
class ErrorBoundary extends Component {
  state = { error: null, info: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { this.setState({ info }); }
  render() {
    const { error, info } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="theme-game" style={{ padding: 'var(--space-6)', color: 'var(--color-text)', direction: 'ltr' }}>
        <h2 style={{ color: 'var(--color-danger)' }}>Style guide crashed</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>{String(error?.stack || error)}{info?.componentStack || ''}</pre>
        <button type="button" onClick={() => { try { localStorage.removeItem('styleguide-token-overrides-v2'); } catch { /* ignore */ } location.reload(); }}>Clear saved edits and reload</button>
      </div>
    );
  }
}

export default function StyleGuide() {
  return <AccountGate><ErrorBoundary><Guide /></ErrorBoundary></AccountGate>;
}
