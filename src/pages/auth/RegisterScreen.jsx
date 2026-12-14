import { useState } from 'react';
import { AuthLayout, Button, Input, Notice } from '../../ui';
import { authTexts as T } from '../../auth/texts.he.js';
import { validateEmail, validatePassword, validateName } from '../../auth/validate.js';
import { useAuthAction } from './useAuthAction.js';
import { GoogleButton, OrDivider, FormError, SubmitButton, AltLine, tagline } from './AuthParts.jsx';

export default function RegisterScreen({ auth, onNavigate, onDone, force }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errs, setErrs] = useState({});
  const act = useAuthAction(force, T.errors.emailInUse);

  async function submit(e) {
    e.preventDefault();
    const next = { name: validateName(name), email: validateEmail(email), password: validatePassword(password, { min: 8 }) };
    setErrs(next);
    if (next.name || next.email || next.password) return;
    const user = await act.run(() => auth.signUpWithEmail({ name: name.trim(), email, password }));
    if (user) onDone?.(user);
  }
  async function google() {
    const user = await act.run(() => auth.signInWithGoogle());
    if (user) onDone?.(user);
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'contents' }}>
      <AuthLayout
        title={T.register.title} subtitle={T.register.subtitle} tagline={tagline}
        tools={<Button variant="ghost" size="sm" icon="globe">{T.langToggle}</Button>}
        fields={(
          <>
            <GoogleButton loading={act.loading} onClick={google}>{T.common.googleRegister}</GoogleButton>
            <OrDivider />
            <Input label={T.common.name} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} />
            <Input label={T.common.email} type="email" dir="ltr" autoComplete="email" style={{ textAlign: 'right' }}
              value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
            <Input label={T.common.password} type="password" dir="ltr" autoComplete="new-password" style={{ textAlign: 'right' }}
              hint={T.register.passwordHint} value={password} onChange={(e) => setPassword(e.target.value)} error={errs.password} />
            <FormError>{act.error}</FormError>
            <Notice tone="warning">{T.retention}</Notice>
            <Notice>{T.adminSees}</Notice>
          </>
        )}
        primary={<SubmitButton loading={act.loading} loadingLabel={T.register.loadingLabel}>{T.register.submit}</SubmitButton>}
        alt={<AltLine text={T.register.haveAccount} linkText={T.register.toLogin} onClick={() => onNavigate?.('login')} />}
      />
    </form>
  );
}
