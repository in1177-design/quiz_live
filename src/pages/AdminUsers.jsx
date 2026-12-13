// Admin-only, read-only view: every account and its games. Route: /#/users
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountGate from '../components/AccountGate.jsx';
import { Button, Card, Notice, Badge } from '../ui';
import { isAdmin, listUsers, readUserGames } from '../data/index.js';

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

function UsersList() {
  const [state, setState] = useState({ loading: true });
  const [open, setOpen] = useState(null);
  useEffect(() => {
    (async () => {
      if (!(await isAdmin())) return setState({ loading: false, denied: true });
      try { setState({ loading: false, users: await listUsers() }); } catch { setState({ loading: false, error: true }); }
    })();
  }, []);
  if (state.loading) return <div className="dim">טוען…</div>;
  if (state.denied) return <Notice icon="warn" tone="warning">מסך זה למנהלת המערכת בלבד.</Notice>;
  if (state.error) return <Notice icon="warn" tone="warning">הקריאה נכשלה. בדקו שהכללים פורסמו.</Notice>;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <Notice icon="checkCircle">תצוגה לקריאה בלבד: אפשר לראות משחקים של משתמשים אחרים, לא לשנות.</Notice>
      {state.users.map((u) => (
        <Card key={u.uid} style={{ padding: 12, display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <strong>{u.name || u.email || u.uid}</strong>
            <span className="dim">{u.email}</span>
            <span className="dim">{u.quizzes} חידונים, {u.quests} פעילויות</span>
            <Button variant="ghost" size="sm" onClick={() => setOpen(open === u.uid ? null : u.uid)}>{open === u.uid ? 'סגירה' : 'צפייה'}</Button>
          </div>
          {open === u.uid && <UserGames user={u} />}
        </Card>
      ))}
    </div>
  );
}

export default function AdminUsers() {
  return (
    <AccountGate>
      <div dir="rtl" style={{ padding: 24, maxWidth: 640, margin: '0 auto', display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>משתמשים ומשחקים</h2>
        <UsersList />
        <Link to="/admin" className="dim">חזרה לניהול</Link>
      </div>
    </AccountGate>
  );
}
