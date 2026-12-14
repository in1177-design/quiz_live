import { useState } from 'react';
import { AuthLayout, Button, Input, Notice } from '../../ui';
import { authTexts as T } from '../../auth/texts.he.js';
import { validateEmail, validatePassword } from '../../auth/validate.js';
import { useAuthAction } from './useAuthAction.js';
import { GoogleButton, OrDivider, FormError, SubmitButton, AltLine, tagline } from './AuthParts.jsx';

// props: auth (the auth service), onNavigate('register'|'forgot'), onDone(user), force ('loading'|'error').
export default function LoginScreen({ auth, onNavigate, onDone, force }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errs, setErrs] = useState({});
  const act = useAuthAction(force, T.errors.invalidCredentials);

  async function submit(e) {
    e.preventDefault();
    const next = { email: validateEmail(email), password: validatePassword(password) };
    setErrs(next);
    if (next.email || next.password) return;
    const user = await act.run(() => auth.signInWithEmail(email, password));
    if (user) onDone?.(user);
  }
  async function google() {
    const user = await act.run(() => auth.signInWithGoogle());
    if (user) onDone?.(user);
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'contents' }}>
      <AuthLayout
        title={T.login.title} subtitle={T.login.subtitle} tagline={tagline}
        tools={<Button variant="ghost" size="sm" icon="globe">{T.langToggle}</Button>}
        fields={(
          <>
            <GoogleButton loading={act.loading} onClick={google}>{T.common.google}</GoogleButton>
            <OrDivider />
            <Input label={T.common.email} type="email" dir="ltr" autoComplete="email" style={{ textAlign: 'right' }}
              value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
            <Input label={T.common.password} type="password" dir="ltr" autoComplete="current-password" style={{ textAlign: 'right' }}
              value={password} onChange={(e) => setPassword(e.target.value)} error={errs.password} />
            <FormError>{act.error}</FormError>
            <div className="auth-alt auth-alt--start">
              <button type="button" className="auth-link" onClick={() => onNavigate?.('forgot')}>{T.login.forgot}</button>
            </div>
            <Notice>{T.adminSees}</Notice>
          </>
        )}
        primary={<SubmitButton loading={act.loading} loadingLabel={T.login.loadingLabel}>{T.login.submit}</SubmitButton>}
        alt={<AltLine text={T.login.noAccount} linkText={T.login.toRegister} onClick={() => onNavigate?.('register')} />}
      />
    </form>
  );
}
