// Real sign-in page. Route: /#/account. Shows login / register / forgot-password (the same screens as
// the /#/auth demo, but with real Firebase Authentication); once signed in shows who you are.
import { useState } from 'react';
import { useAuthUser } from './auth/useAuthUser.js';
import './auth/auth.css';
import { Button, Notice, PageHeader } from '../ui';
import AppFrame from '../components/AppFrame.jsx';
import ProfileForm from '../components/ProfileForm.jsx';
import { auth } from '../auth/index.js';
import { copyLegacyGamesToMe, copyGamesToNewPlace, copyGamesBack, GAME_COPY_ENABLED } from '../data/index.js';
import LoginScreen from './auth/LoginScreen.jsx';
import RegisterScreen from './auth/RegisterScreen.jsx';
import ForgotScreen from './auth/ForgotScreen.jsx';

const SCREENS = { login: LoginScreen, register: RegisterScreen, forgot: ForgotScreen };

// Copies the old shared quizzes/activities into this account's own folder. Copy only: the old data stays.
function CopyMyData() {
  const [state, setState] = useState({ busy: false, msg: null, error: false });
  async function run() {
    if (!confirm('להעתיק את החידונים והפעילויות הקיימים לחשבון שלך? הנתונים הישנים נשארים כמו שהם.')) return;
    setState({ busy: true, msg: null, error: false });
    try {
      const r = await copyLegacyGamesToMe();
      setState({ busy: false, error: false, msg: `הועתקו ${r.quizzes} חידונים ו-${r.quests} פעילויות${r.skipped ? ` (${r.skipped} כבר היו בחשבון ודולגו)` : ''}.` });
    } catch (err) {
      console.error(err);
      setState({ busy: false, error: true, msg: 'ההעתקה נכשלה. נסו שוב.' });
    }
  }
  return (
    <>
      <Button variant="primary" onClick={run} disabled={state.busy}>{state.busy ? 'מעתיק…' : 'העתקת הנתונים שלי לחשבון'}</Button>
      {state.msg && <Notice icon="checkCircle" tone={state.error ? 'warning' : 'info'}>{state.msg}</Notice>}
    </>
  );
}

// One-time move of my saved games to the new unified shape and place (and the way back). "Dry run" only
// shows a report. The old games are never changed by the copy; the copy back returns edits to the old place.
const STATUS_TEXT = { copy: 'יועתקו', exists: 'כבר הועתקו', stopped: 'נעצרו בבדיקה', remove: 'יוסרו מהמקום החדש', back: 'יוחזרו למקום הישן', conflict: 'דורשים החלטה' };
function describeReport(r) {
  const parts = Object.entries(r.counts).map(([k, n]) => `${n} ${STATUS_TEXT[k] || k}`);
  const problems = r.rows.filter((x) => x.problems.length).map((x) => `• ${x.title || x.id}: ${x.problems.join('; ')}`);
  const added = r.rows.filter((x) => x.added.length).length;
  return [`${r.dryRun ? 'הרצה יבשה (לא נכתב כלום)' : 'בוצע'}: ${parts.join(', ') || 'אין משחקים'}.`, added ? `ב-${added} משחקים נוספו ערכי ברירת מחדל.` : '', ...problems].filter(Boolean).join('\n');
}

function CopyGamesToNewPlace() {
  const [state, setState] = useState({ busy: false, msg: null, error: false });
  if (!GAME_COPY_ENABLED) return null;
  async function run(fn, options, question) {
    if (question && !confirm(question)) return;
    setState({ busy: true, msg: null, error: false });
    try {
      setState({ busy: false, error: false, msg: describeReport(await fn(options)) });
    } catch (err) {
      console.error(err);
      setState({ busy: false, error: true, msg: 'הפעולה נכשלה. נסו שוב.' });
    }
  }
  return (
    <>
      <Button variant="secondary" onClick={() => run(copyGamesToNewPlace, { dryRun: true })} disabled={state.busy}>הרצה יבשה: בדיקת ההעתקה למבנה החדש</Button>
      <Button variant="primary" onClick={() => run(copyGamesToNewPlace, { dryRun: false }, 'להעתיק את המשחקים שלך למבנה החדש? המשחקים הישנים נשארים כמו שהם.')} disabled={state.busy}>העתקת המשחקים למבנה החדש</Button>
      <Button variant="secondary" onClick={() => run(copyGamesBack, { dryRun: false }, 'להחזיר את המשחקים למבנה הישן? עריכות שנעשו במבנה החדש יועתקו חזרה.')} disabled={state.busy}>העתקה הפוכה</Button>
      {state.msg && <Notice icon="checkCircle" tone={state.error ? 'warning' : 'info'}><span style={{ whiteSpace: 'pre-line' }}>{state.msg}</span></Notice>}
    </>
  );
}

export default function Account() {
  const [user, setUser] = useAuthUser();
  const [screen, setScreen] = useState('login');

  if (user === undefined) return <div dir="rtl" style={{ padding: 24, color: '#fff' }}>טוען…</div>;
  if (user) {
    return (
      <AppFrame title="חשבון">
        <PageHeader title="חשבון" />
        <div style={{ display: 'grid', gap: 12, maxWidth: 640 }}>
          <Notice icon="checkCircle">מחוברים כ-{user.name} ({user.email}).</Notice>
          <ProfileForm />
          <CopyMyData />
          <CopyGamesToNewPlace />
          <Button variant="secondary" onClick={() => auth.signOut()}>התנתקות</Button>
        </div>
      </AppFrame>
    );
  }
  const Screen = SCREENS[screen];
  return <div className="account-page" dir="rtl"><Screen key={screen} auth={auth} onNavigate={setScreen} onDone={setUser} /></div>;
}
