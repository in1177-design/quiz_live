// One sample screen inside the app shell, shared by the style guide's "מעטפת" tab and the standalone
// preview (/#/shell-preview?mode=creator|game&zones=0|1), so what you open in a window is exactly what the tab shows.
import { AppShell, Button, Card, Grid, Col, SegmentedProgress } from '../ui';

const NAV = {
  items: [
    { id: 'games', label: 'המשחקים שלי', icon: 'grid', children: [{ id: 'all', label: 'הכול', count: 3 }, { id: 'draft', label: 'טיוטות', count: 1 }] },
    { id: 'events', label: 'אירועים', icon: 'calendar' },
    { id: 'account', label: 'חשבון', icon: 'user' },
  ],
  footer: [{ id: 'users', label: 'ניהול משתמשים', icon: 'shield', badge: 'מנהלת' }],
  current: 'games', sub: true, subCurrent: 'all',
};

export default function ShellSample({ mode = 'creator', zones = true }) {
  const game = mode === 'game';
  return (
    <AppShell
      mode={mode}
      zones={zones}
      nav={game ? undefined : NAV}
      title={game ? 'מסיבת בת מצווה של נועה' : 'המשחקים שלי'}
      crumbs={game ? undefined : ['המשחקים שלי', 'הכול']}
      tools={<Button variant="ghost" size="sm" icon="globe">עב</Button>}
      progress={game ? <SegmentedProgress total={8} current={3} label="התקדמות" /> : undefined}
      actions={<Button variant="primary">{game ? 'שליחת תשובה' : 'משחק חדש'}</Button>}
    >
      <h2 style={{ margin: 0 }}>{game ? 'שאלה לדוגמה' : 'המשחקים שלי'}</h2>
      <div className="dim">אזור התוכן והרשת שלו</div>
      <Grid ruler>{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</Grid>
      <Grid>
        {['א', 'ב', 'ג'].map((t) => <Col key={t} sm={4} md={4} lg={4}><Card>{t}</Card></Col>)}
      </Grid>
    </AppShell>
  );
}
