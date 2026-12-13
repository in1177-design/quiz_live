// Admin-only, read-only data screen: users, games and events, live, with search and sort. Route: /#/users
import { useEffect, useState } from 'react';
import AccountGate from '../components/AccountGate.jsx';
import AppFrame from '../components/AppFrame.jsx';
import DataTable from '../components/DataTable.jsx';
import { Notice, Badge, PageHeader } from '../ui';
import { isAdmin, readUserGames, watchAdminData } from '../data/index.js';
import { EVENT_STATUS_LABEL } from './MyEvents.jsx';

function UserGames({ user }) {
  const [games, setGames] = useState(null);
  useEffect(() => { readUserGames(user.uid).then(setGames).catch(() => setGames({ quizzes: [], quests: [], error: true })); }, [user.uid]);
  if (!games) return <div className="dim">טוען…</div>;
  const rows = [...games.quizzes.map((g) => ({ ...g, kind: 'חידון' })), ...games.quests.map((g) => ({ ...g, kind: 'פעילות' }))];
  if (games.error) return <Notice icon="warn" tone="warning">אין הרשאת קריאה.</Notice>;
  if (!rows.length) return <div className="dim">אין משחקים.</div>;
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {rows.map((g) => (
        <div key={g.kind + g.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Badge>{g.kind}</Badge><span>{g.title || g.name || g.id}</span>
          {g.joinCode && <span className="dim">קוד {g.joinCode}</span>}
        </div>
      ))}
    </div>
  );
}

// One labelled detail from the profile; an empty value shows a dash.
function Fact({ label, children }) {
  return (
    <div style={{ display: 'grid', gap: 2 }}>
      <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{label}</span>
      <span>{children || <span className="dim">—</span>}</span>
    </div>
  );
}

const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('he-IL') : '');
const KIND = { quiz: 'חידון', quest: 'פעילות' };
const STATUS_TONE = { live: 'success', scheduled: 'primary', ended: 'neutral', archived: 'neutral', draft: 'warning' };

const USER_COLS = [
  { key: 'name', label: 'שם', primary: true, value: (u) => u.name || u.email || u.uid },
  { key: 'email', label: 'אימייל' },
  { key: 'role', label: 'תפקיד' },
  { key: 'quizzes', label: 'חידונים', numeric: true },
  { key: 'quests', label: 'פעילויות', numeric: true },
  { key: 'events', label: 'אירועים', numeric: true },
];
const GAME_COLS = [
  { key: 'title', label: 'כותרת', primary: true, value: (g) => g.title || g.id },
  { key: 'kind', label: 'סוג', value: (g) => KIND[g.kind], render: (g) => <Badge tone={g.kind === 'quest' ? 'accent' : 'primary'}>{KIND[g.kind]}</Badge> },
  { key: 'owner', label: 'בעלים' },
  { key: 'joinCode', label: 'קוד' },
  { key: 'updatedAt', label: 'עודכן', numeric: true, render: (g) => fmtDate(g.updatedAt) || <span className="dim">—</span> },
];
const EVENT_COLS = [
  { key: 'name', label: 'שם', primary: true, value: (e) => e.name || e.id },
  { key: 'owner', label: 'בעלים' },
  { key: 'date', label: 'תאריך', numeric: true },
  { key: 'status', label: 'סטטוס', value: (e) => EVENT_STATUS_LABEL[e.status], render: (e) => <Badge tone={STATUS_TONE[e.status]}>{EVENT_STATUS_LABEL[e.status]}</Badge> },
  { key: 'games', label: 'משחקים', numeric: true },
  { key: 'joinCode', label: 'קוד' },
];

function UserDetails({ u }) {
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, fontSize: 'var(--fs-sm)' }}>
        <Fact label="רוצה לבנות">{u.wantsToBuild.join(', ')}{u.note ? ' · ' + u.note : ''}</Fact>
        <Fact label="הגיע דרך">{u.heardFrom}</Fact>
        <Fact label="טלפון">{u.phone}</Fact>
        <Fact label="עדכונים">{u.marketing ? 'מאשר' : ''}</Fact>
      </div>
      <UserGames user={u} />
    </>
  );
}

export default function AdminUsers() {
  const [state, setState] = useState({ loading: true });
  const [tab, setTab] = useState('users');
  useEffect(() => {
    let off = () => {};
    let gone = false;
    (async () => {
      if (!(await isAdmin())) return !gone && setState({ loading: false, denied: true });
      off = watchAdminData((data) => !gone && setState({ loading: false, data }), () => !gone && setState({ loading: false, error: true }));
    })();
    return () => { gone = true; off(); };
  }, []);
  const d = state.data;
  const sub = {
    parent: 'users', current: tab, onSelect: setTab,
    items: [['users', 'משתמשים'], ['games', 'משחקים'], ['events', 'אירועים']].map(([id, label]) => ({ id, label, count: d ? d[id].length : undefined })),
  };
  let content;
  if (state.loading) content = <div className="dim">טוען…</div>;
  else if (state.denied) content = <Notice icon="warn" tone="warning">מסך זה למנהלת המערכת בלבד.</Notice>;
  else if (state.error) content = <Notice icon="warn" tone="warning">הקריאה נכשלה. בדקו שהכללים פורסמו.</Notice>;
  else if (tab === 'users') content = <DataTable key="users" columns={USER_COLS} rows={d.users} search={['name', 'email', 'role', 'uid']} initialSort={{ key: 'name', dir: 'asc' }} expand={(u) => <UserDetails u={u} />} empty="אין משתמשים." />;
  else if (tab === 'games') content = <DataTable key="games" columns={GAME_COLS} rows={d.games} search={['title', 'owner', 'joinCode']} initialSort={{ key: 'updatedAt', dir: 'desc' }} empty="אין משחקים." />;
  else content = <DataTable key="events" columns={EVENT_COLS} rows={d.events} search={['name', 'owner', 'joinCode']} initialSort={{ key: 'date', dir: 'desc' }} empty="אין אירועים." />;
  return (
    <AccountGate badge={false}>
      <AppFrame title="ניהול משתמשים" crumbs={['ניהול משתמשים', { users: 'משתמשים', games: 'משחקים', events: 'אירועים' }[tab]]} sub={sub}>
        <PageHeader title="נתונים" subtitle="תצוגת קריאה בלבד, מתעדכנת חי" />
        {content}
      </AppFrame>
    </AccountGate>
  );
}
