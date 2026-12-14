// Real sign-in page. Route: /#/account. Shows login / register / forgot-password (the same screens as
// the /#/auth demo, but with real Firebase Authentication); once signed in shows who you are.
import { useState } from 'react';
import { useAuthUser } from './auth/useAuthUser.js';
import './auth/auth.css';
import { Button, Notice, PageHeader } from '../ui';
import AppFrame from '../components/AppFrame.jsx';
import ProfileForm from '../components/ProfileForm.jsx';
import { auth } from '../auth/index.js';
import { copyLegacyGamesToMe } from '../data/index.js';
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
          <Button variant="secondary" onClick={() => auth.signOut()}>התנתקות</Button>
        </div>
      </AppFrame>
    );
  }
  const Screen = SCREENS[screen];
  return <div className="account-page" dir="rtl"><Screen key={screen} auth={auth} onNavigate={setScreen} onDone={setUser} /></div>;
}
