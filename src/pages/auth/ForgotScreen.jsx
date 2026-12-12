import { useState } from 'react';
import { AuthLayout, Button, Input, Notice } from '../../ui';
import { authTexts as T } from '../../auth/texts.he.js';
import { validateEmail } from '../../auth/validate.js';
import { useAuthAction } from './useAuthAction.js';
import { FormError, SubmitButton, AltLine, tagline } from './AuthParts.jsx';

// force: 'loading' | 'error' | 'success'
export default function ForgotScreen({ auth, onNavigate, force }) {
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const act = useAuthAction(force, T.errors.network);
  const done = sent || force === 'success';

  async function submit(e) {
    e.preventDefault();
    const v = validateEmail(email);
    setErr(v);
    if (v) return;
    const ok = await act.run(async () => { await auth.sendPasswordReset(email); return true; });
    if (ok) setSent(true);
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'contents' }}>
      <AuthLayout
        title={T.forgot.title} subtitle={T.forgot.subtitle} tagline={tagline}
        tools={<Button variant="ghost" size="sm" icon="globe">{T.langToggle}</Button>}
        fields={done ? (
          <Notice icon="checkCircle"><b>{T.forgot.sentTitle}.</b> {T.forgot.sentBody}</Notice>
        ) : (
          <>
            <Input label={T.common.email} type="email" dir="ltr" autoComplete="email" style={{ textAlign: 'right' }}
              value={email} onChange={(e) => setEmail(e.target.value)} error={err} />
            <FormError>{act.error}</FormError>
          </>
        )}
        primary={done
          ? <Button block iconEnd="arrowLeft" onClick={() => onNavigate?.('login')}>{T.common.backToLogin}</Button>
          : <SubmitButton loading={act.loading} loadingLabel={T.forgot.loadingLabel}>{T.forgot.submit}</SubmitButton>}
        alt={done ? null : <AltLine text="" linkText={T.common.backToLogin} onClick={() => onNavigate?.('login')} />}
      />
    </form>
  );
}
