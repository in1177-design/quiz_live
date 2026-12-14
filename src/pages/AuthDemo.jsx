// Demo of the sign-in screens with every state. Route: /#/auth
// Uses the in-memory auth stub (src/auth/authStub.js): nothing real is signed in, nothing is written anywhere.
import { useState } from 'react';
import './auth/auth.css';
import { Toggle, Notice } from '../ui';
import { auth } from '../auth/authStub.js';
import LoginScreen from './auth/LoginScreen.jsx';
import RegisterScreen from './auth/RegisterScreen.jsx';
import ForgotScreen from './auth/ForgotScreen.jsx';

const SCREENS = { login: LoginScreen, register: RegisterScreen, forgot: ForgotScreen };

export default function AuthDemo() {
  const [screen, setScreen] = useState('login');
  const [state, setState] = useState('empty');
  const [device, setDevice] = useState('m');
  const [done, setDone] = useState(null);
  const Screen = SCREENS[screen];
  const force = state === 'empty' ? undefined : state;

  return (
    <div className="authdemo" dir="rtl">
      <div className="authdemo__bar">
        <div className="authdemo__grp">מסך
          <Toggle value={screen} onChange={(v) => { setScreen(v); setDone(null); }} options={[['login', 'כניסה'], ['register', 'הרשמה'], ['forgot', 'שכחתי סיסמה']]} />
        </div>
        <div className="authdemo__grp">מצב
          <Toggle value={state} onChange={setState} options={[['empty', 'ריק'], ['loading', 'טעינה'], ['error', 'שגיאה'], ...(screen === 'forgot' ? [['success', 'נשלח']] : [])]} />
        </div>
        <div className="authdemo__grp">מכשיר
          <Toggle value={device} onChange={setDevice} options={[['m', 'מובייל'], ['d', 'מסך גדול']]} />
        </div>
      </div>
      <div className="authdemo__note">
        <Notice>שכבת כניסה מדומה בלבד, בלי Firebase ובלי Google אמיתי. אפשר לנסות: demo@example.com עם הסיסמה password1 נכנס; סיסמה אחרת נותנת שגיאה; אימייל שמכיל offline נותן שגיאת רשת.</Notice>
        {done && <Notice icon="checkCircle">נכנסתם כ-{done.name} ({done.email}). בחיבור אמיתי כאן עוברים למרחב האישי.</Notice>}
      </div>
      <div className="authdemo__stage">
        <div className={`authdemo__frame ${device === 'd' ? 'authdemo__frame--wide' : ''}`}>
          <Screen key={screen + state} auth={auth} force={force} onNavigate={(s) => { setScreen(s); setState('empty'); }} onDone={setDone} />
        </div>
      </div>
    </div>
  );
}
