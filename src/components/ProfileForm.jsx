import { useEffect, useState } from 'react';
import { Button, Card, ChipGroup, Input, Notice, Section, Switch, TextArea } from '../ui';
import {
  PROFILE_ROLES, PROFILE_BUILDS, PROFILE_HEARD, PROFILE_NOTE_MAX,
  readMyProfile, saveProfile, profileError,
} from '../data/index.js';

// The profile fields on the account page. Every field is optional; one Save button.
// The phone is kept only with its own consent. Marketing consent is separate (its time is recorded when it turns on).
export default function ProfileForm() {
  const [loaded, setLoaded] = useState(null); // what is saved, null while loading
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | saving | saved | error
  const [showError, setShowError] = useState(false);

  useEffect(() => {
    readMyProfile().then((p) => { setLoaded(p); setForm(p); }).catch(() => setStatus('loadError'));
  }, []);

  if (status === 'loadError') return <Notice icon="warn" tone="warning">לא הצלחנו לטעון את הפרטים. נסו לרענן את הדף.</Notice>;
  if (!form) return <div className="dim">טוען…</div>;

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); if (status !== 'idle') setStatus('idle'); };
  const error = profileError(form);

  async function save() {
    if (error) { setShowError(true); return; }
    setShowError(false);
    setStatus('saving');
    try {
      await saveProfile(form, loaded);
      const keep = form.phone.trim() && form.phoneConsent;
      const next = { ...form, phone: keep ? form.phone.trim() : '', phoneConsent: !!keep };
      setLoaded(next); setForm(next);
      setStatus('saved');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  }

  return (
    <Card style={{ display: 'grid', gap: 'var(--space-5)' }}>
      <Section title="קצת עליי">
        <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
          <ChipGroup label="מי אני כאן?" options={PROFILE_ROLES} value={form.role} onChange={(role) => set({ role })} />
          <ChipGroup label="מה אני רוצה לבנות?" hint="אפשר לבחור כמה" multiple options={PROFILE_BUILDS}
            value={form.wantsToBuild} onChange={(wantsToBuild) => set({ wantsToBuild })} />
          <TextArea label="רוצים לפרט? (לא חובה)" maxLength={PROFILE_NOTE_MAX} rows={3} value={form.note}
            hint={`${form.note.length}/${PROFILE_NOTE_MAX}`} onChange={(e) => set({ note: e.target.value })} />
          <ChipGroup label="איך הגעתי ל-Class Quest?" options={PROFILE_HEARD} value={form.heardFrom} onChange={(heardFrom) => set({ heardFrom })} />
        </div>
      </Section>
      <Section title="יצירת קשר">
        <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
          <Input label="טלפון (לא חובה)" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" style={{ maxWidth: 280 }}
            placeholder="050-0000000" value={form.phone} onChange={(e) => set({ phone: e.target.value })}
            error={showError && error ? error : undefined} />
          <Switch label="מאשרים ליצור איתי קשר בטלפון בנוגע למשחקים ולאירועים שלי" checked={form.phoneConsent} onChange={(phoneConsent) => set({ phoneConsent })} />
          <Switch label="אשמח לקבל עדכונים ורעיונות לאירועים. אפשר לבטל בכל רגע" checked={form.marketingConsent} onChange={(marketingConsent) => set({ marketingConsent })} />
        </div>
      </Section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
        <Button icon="save" onClick={save} disabled={status === 'saving'}>{status === 'saving' ? 'שומר…' : 'שמירה'}</Button>
        {status === 'saved' && <span role="status" style={{ color: 'var(--color-success)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>נשמר</span>}
        {status === 'error' && <span role="alert" style={{ color: 'var(--color-danger)' }}>השמירה נכשלה. נסו שוב.</span>}
      </div>
    </Card>
  );
}
