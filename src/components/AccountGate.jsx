import { useState, useEffect } from 'react';
import { saveMyProfile } from '../data/index.js';
import '../pages/auth/auth.css';
import { auth } from '../auth/index.js';
import { Button } from '../ui';
import { useAuthUser } from '../pages/auth/useAuthUser.js';
import LoginScreen from '../pages/auth/LoginScreen.jsx';
import RegisterScreen from '../pages/auth/RegisterScreen.jsx';
import ForgotScreen from '../pages/auth/ForgotScreen.jsx';

const SCREENS = { login: LoginScreen, register: RegisterScreen, forgot: ForgotScreen };

// Owner screens (admin, host, remote, editors) open only for a signed-in account; this replaces the
// old shared password. Guests (anonymous) do not count. Shows the same login / register / forgot
// screens as #/account. `label` is kept for call sites but the sign-in screens carry their own title.
export default function AccountGate({ children, badge = true }) {
  const [user, setUser] = useAuthUser();
  const [screen, setScreen] = useState('login');
  useEffect(() => { if (user && !user.anonymous) saveMyProfile(user); }, [user?.uid]);
  if (user === undefined) return <div dir="rtl" style={{ padding: 24, color: '#fff' }}>טוען…</div>;
  if (user && !user.anonymous) {
    return (
      <>
        {badge && (
          <div dir="rtl" style={{ position: 'fixed', top: 8, left: 8, zIndex: 50, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <span className="dim" title={user.email}>{user.name}</span>
            <Button variant="ghost" size="sm" onClick={() => auth.signOut()}>התנתקות</Button>
          </div>
        )}
        {children}
      </>
    );
  }
  const Screen = SCREENS[screen];
  return <div className="account-page" dir="rtl"><Screen key={screen} auth={auth} onNavigate={setScreen} onDone={setUser} /></div>;
}
