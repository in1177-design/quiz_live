// Demo of the app shell frame in both modes and both devices. Route: /#/shell
// Nothing here is connected to real data; it only shows how screens will sit in the frame.
import { useState } from 'react';
import './ShellDemo.css';
import {
  AppShell, AuthLayout, PageHeader, RowList, ListRow, SegmentedProgress, Notice, QRBlock, LinkField,
  Button, IconButton, Input, Switch, Badge, Icon, Toggle,
} from '../ui';

const NAV = {
  items: [
    { id: 'games', label: 'המשחקים שלי', icon: 'grid', children: [{ id: 'all', label: 'הכול', count: 3 }, { id: 'journey', label: 'מסעות', count: 1 }, { id: 'trivia', label: 'טריוויה', count: 1 }, { id: 'mixed', label: 'מעורב', count: 1 }] },
    { id: 'events', label: 'אירועים', icon: 'calendar' },
    { id: 'account', label: 'חשבון', icon: 'user' },
  ],
  footer: [{ id: 'users', label: 'משתמשים', icon: 'shield', badge: 'מנהלת' }],
};

const tools = (
  <>
    <Button variant="ghost" size="sm" icon="globe">עב</Button>
    <span className="sh-avatar">י</span>
  </>
);

const GAMES = [
  ['מסע בעיר העתיקה', '8 שלבים · אירוע אחרון 3.12', 'מסע', 'accent'],
  ['חידון משפחת לוי', '12 שלבים · אין אירועים עדיין', 'טריוויה'],
  ['יום כיתה: הכרות', '6 שלבים · אירוע אחרון 20.11', 'מעורב'],
];

function Screens({ go, sub }) {
  const creator = (tab, title, body, actions) => (
    <AppShell nav={{ ...NAV, sub, subCurrent: 'all', current: tab, onSelect: (id) => go(id === 'events' ? 'prep' : 'games') }} title={title} tools={tools} actions={actions}>
      {body}
    </AppShell>
  );
  return {
    games: () => creator('games', 'המשחקים שלי', (
      <>
        <PageHeader title="המשחקים שלי" subtitle="3 משחקים" />
        <div className="demo-live">
          <span className="demo-dot" />
          <div className="demo-live__text"><b>מסיבת בת מצווה של נועה</b><span>אירוע פעיל · 3 קבוצות · שלב 4 מתוך 8</span></div>
          <Button size="sm" icon="play" onClick={() => go('host')}>למסך המנחה</Button>
        </div>
        <RowList>
          {GAMES.map(([t, s, b, tone]) => <ListRow key={t} icon="image" title={t} subtitle={s} trailing={<Badge tone={tone}>{b}</Badge>} onClick={() => go('studio')} />)}
        </RowList>
        <Notice>תמונות מאירוע נשמרות 30 יום מסיומו.</Notice>
      </>
    ), <Button icon="plus">משחק חדש</Button>),
    studio: () => creator('games', 'המשחקים שלי · מסע בעיר העתיקה', (
      <>
        <PageHeader title="מסע בעיר העתיקה" subtitle="סטודיו: התוכן יעוצב בשלב נפרד" />
        <div className="demo-slot"><Icon name="edit" size={24} />אזור עריכת השלב</div>
      </>
    ), (
      <>
        <Button icon="save">שמירה</Button>
        <Button variant="secondary" icon="calendar" onClick={() => go('prep')}>הכנת אירוע</Button>
      </>
    )),
    prep: () => creator('events', 'אירועים · הכנת אירוע', (
      <>
        <PageHeader title="הכנת אירוע" subtitle="מסע בעיר העתיקה" />
        <div className="demo-prep">
          <div className="demo-col">
            <LinkField label="קישור הצטרפות" value="quiz.inithings.net/j/noa12" />
            <RowList><ListRow icon="lock" title="קוד PIN" subtitle="אופציונלי, להצטרפות בלי קישור" trailing={<Switch checked={false} onChange={() => {}} />} /></RowList>
          </div>
          <QRBlock value="https://quiz.inithings.net/j/noa12" />
        </div>
      </>
    ), (
      <>
        <Button icon="play" onClick={() => go('host')}>הפעלת האירוע</Button>
        <Button variant="secondary">שמירה לאחר כך</Button>
      </>
    )),
    login: () => (
      <AuthLayout
        title="כניסה" subtitle="ברוכים השבים" tools={<Button variant="ghost" size="sm" icon="globe">עב</Button>}
        tagline={<>כל אירוע הוא <em>מסע</em> קטן</>}
        fields={(
          <>
            <Button variant="secondary" block>המשך עם Google</Button>
            <Input label="אימייל" type="email" dir="ltr" style={{ textAlign: 'right' }} defaultValue="mom@example.com" />
            <Input label="סיסמה" type="password" dir="ltr" style={{ textAlign: 'right' }} defaultValue="password" />
          </>
        )}
        primary={<Button block iconEnd="arrowLeft" onClick={() => go('games')}>כניסה</Button>}
        alt={<div className="demo-alt">אין לך חשבון? <a href="#/shell" onClick={(e) => { e.preventDefault(); go('register'); }}>הרשמה</a></div>}
      />
    ),
    register: () => (
      <AuthLayout
        title="הרשמה" subtitle="פותחים חשבון ובונים משחק ראשון" tools={<Button variant="ghost" size="sm" icon="globe">עב</Button>}
        tagline={<>כל אירוע הוא <em>מסע</em> קטן</>}
        fields={(
          <>
            <Input label="שם" defaultValue="יעל" />
            <Input label="אימייל" type="email" dir="ltr" style={{ textAlign: 'right' }} defaultValue="mom@example.com" />
            <Input label="סיסמה" type="password" dir="ltr" style={{ textAlign: 'right' }} defaultValue="password" />
            <Notice>תמונות מאירוע נשמרות 30 יום ואז נמחקות. אפשר להוריד אותן לפני כן.</Notice>
          </>
        )}
        primary={<Button block iconEnd="arrowLeft" onClick={() => go('games')}>יצירת חשבון</Button>}
        alt={<div className="demo-alt">כבר יש חשבון? <a href="#/shell" onClick={(e) => { e.preventDefault(); go('login'); }}>כניסה</a></div>}
      />
    ),
    join: () => (
      <AppShell mode="game" title="מסיבת בת מצווה של נועה" actions={<Button iconEnd="arrowLeft" onClick={() => go('player')}>כניסה למשחק</Button>}>
        <h2 className="demo-h2">מצטרפים למשחק</h2>
        <Input label="איך קוראים לך?" defaultValue="מיכל" />
        <Toggle label="קבוצה" value="b" onChange={() => {}} options={[['a', 'הנמרים'], ['b', 'הכוכבים'], ['c', 'הברקים']]} />
      </AppShell>
    ),
    player: () => (
      <AppShell
        mode="game" title="שלב 4 מתוך 8"
        start={<Badge tone="accent"><Icon name="users" size={14} /> הכוכבים</Badge>}
        end={<><Icon name="timer" size={18} /><b>00:42</b></>}
        progress={<SegmentedProgress total={8} current={3} label="התקדמות" />}
        actions={<Button iconEnd="arrowLeft">שליחת תשובה</Button>}
      >
        <div className="demo-loc"><Icon name="riddle" size={18} />ספריית העיר, הכניסה הראשית</div>
        <h2 className="demo-h2">אני לא חי, אבל אני גדל. אין לי ריאות, אבל אני צריך אוויר. מה אני?</h2>
        <div className="demo-tiles">
          {['אש', 'ענן', 'קרח', 'צל'].map((t, i) => <div key={t} className={`demo-tile${i === 0 ? ' sel' : ''}`} style={{ background: `var(--answer-${i + 1})` }}><small>{'אבגד'[i]}</small>{t}</div>)}
        </div>
      </AppShell>
    ),
    host: () => (
      <AppShell
        mode="game" width="wide" title="מסיבת בת מצווה של נועה"
        start={<IconButton icon="arrowRight" label="חזרה למצב יוצר" variant="secondary" onClick={() => go('games')} />}
        end={<Badge tone="success">חי</Badge>}
        progress={<SegmentedProgress total={8} current={3} label="התקדמות" />}
        actions={(
          <>
            <Button iconEnd="arrowLeft">השלב הבא</Button>
            <IconButton icon="pause" label="השהיה" variant="secondary" />
          </>
        )}
      >
        <h2 className="demo-h2">שלב 4 · חידה</h2>
        {[['הנמרים', 100, 'הגיעו'], ['הכוכבים', 66, 'עונים'], ['הברקים', 33, 'בדרך']].map(([n, p, s]) => (
          <div key={n} className="demo-prog"><div><b>{n}</b><span>{s}</span></div><div className="demo-bar"><i style={{ width: `${p}%` }} /></div></div>
        ))}
      </AppShell>
    ),
  };
}

const CREATOR = [['games', 'המשחקים שלי'], ['studio', 'סטודיו'], ['prep', 'הכנת אירוע']];
const AUTH = [['login', 'כניסה'], ['register', 'הרשמה']];
const GAME = [['join', 'הצטרפות'], ['player', 'שחקן'], ['host', 'מנחה']];

export default function ShellDemo() {
  const [screen, setScreen] = useState('games');
  const [device, setDevice] = useState('m');
  const [sub, setSub] = useState('off');
  const screens = Screens({ go: setScreen, sub: sub === 'on' });
  return (
    <div className="theme-game demo" dir="rtl">
      <h1 className="demo-h1">מסגרת האפליקציה</h1>
      <p className="demo-lead">שני מצבים (יוצר, משחק), שני מכשירים. אותו קוד מתאים את עצמו לפי רוחב המסגרת: מתחת ל-720 פיקסלים לשוניות תחתונות, מעל סרגל צד.</p>
      <div className="demo-ctl">
        <Toggle label="מכשיר" value={device} onChange={setDevice} options={[['m', 'מובייל'], ['d', 'מסך גדול']]} />
        <Toggle label="רמת ניווט שנייה" value={sub} onChange={setSub} options={[['off', 'כבויה'], ['on', 'פעילה']]} />
        <Toggle label="מצב יוצר" value={screen} onChange={setScreen} options={CREATOR} />
        <Toggle label="כניסה" value={screen} onChange={setScreen} options={AUTH} />
        <Toggle label="מצב משחק" value={screen} onChange={setScreen} options={GAME} />
      </div>
      <div className="demo-stage">
        <div className={`demo-frame demo-frame--${device}`}>{screens[screen]()}</div>
      </div>
    </div>
  );
}
