import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActionBar, Badge, Button, Field, IconButton, Input, ListRow, Modal, MoveButtons, Notice, PageHeader, RowList, Section, TextArea } from '../ui';
import ImageUploadField from '../components/ImageUploadField.jsx';
import { createEvent, updateEvent, readEvent, canEditDate, uploadImage, userFilePath, EVENT_NAME_MAX } from '../data/index.js';
import { compressImage } from '../utils/compressImage.js';
import { useMyGames, gameKey, kindLabel, kindIcon } from '../utils/useMyGames.js';

// "אירוע חדש" and "עריכת אירוע". New: name, date, language, games and their order, optional
// location, description and cover; saving creates the join code. Edit (eventId given): the same
// details; the games of an existing event are managed on the event page itself.
const LANGS = [{ id: 'he', label: 'עברית' }, { id: 'en', label: 'אנגלית' }, { id: 'ru', label: 'רוסית' }];
const tempId = () => Math.random().toString(36).slice(2, 10);

export default function EventForm({ eventId, preselect }) {
  const nav = useNavigate();
  const allGames = useMyGames();
  const editing = !!eventId;
  const [loaded, setLoaded] = useState(!editing);
  const [event, setEvent] = useState(null);
  const [f, setF] = useState({ name: '', date: '', time: '', language: 'he', location: '', description: '', coverImage: '' });
  const [chosen, setChosen] = useState([]);          // [{ gameId, kind, title, cover }]
  const [picker, setPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [coverKey] = useState(tempId);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (!editing) return;
    readEvent(eventId).then((ev) => {
      if (ev) {
        setEvent(ev);
        setF({ name: ev.name || '', date: ev.date || '', time: ev.time || '', language: ev.language || 'he', location: ev.location || '', description: ev.description || '', coverImage: ev.coverImage || '' });
      }
      setLoaded(true);
    }).catch((e) => { setError(errText(e)); setLoaded(true); });
  }, [eventId]);

  // "הפעלה באירוע חדש" from a game: start with that game chosen.
  useEffect(() => {
    if (editing || !preselect || chosen.length) return;
    const g = allGames.find((x) => gameKey(x) === preselect);
    if (g) { setChosen([toChoice(g)]); setF((x) => ({ ...x, name: x.name || g.title || '' })); }
  }, [allGames, preselect]);

  const free = useMemo(() => allGames.filter((g) => !chosen.some((c) => gameKey(c) === gameKey(g))), [allGames, chosen]);
  const move = (i, d) => setChosen((list) => { const n = [...list]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });

  async function onCover(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const blob = await compressImage(file, { maxDim: 1600, quality: 0.85 });
      const url = await uploadImage(userFilePath(`covers/event-${eventId || coverKey}.jpg`), blob);
      setF((x) => ({ ...x, coverImage: url }));
    } catch (err) { setError(errText(err)); }
    setUploading(false);
  }

  async function save() {
    if (!f.name.trim()) { setError('צריך לתת שם לאירוע'); return; }
    setSaving(true); setError('');
    try {
      const fields = { ...f };
      if (editing && !canEditDate(event)) { delete fields.date; delete fields.time; }
      if (editing) {
        await updateEvent(eventId, fields);
        nav(`/quest-host?event=${eventId}`);
      } else {
        const { eventId: id } = await createEvent({ ...fields, games: chosen });
        nav(`/quest-host?event=${id}`);
      }
    } catch (e) { setError(errText(e)); setSaving(false); }
  }

  if (!loaded) return <Notice>טוען…</Notice>;
  if (editing && !event) return <Notice tone="warning">{error || 'האירוע לא נמצא'}</Notice>;
  const dateLocked = editing && !canEditDate(event);

  return (
    <>
      <PageHeader title={editing ? 'עריכת אירוע' : 'אירוע חדש'} subtitle={editing ? event.name : 'שם, תאריך ומשחקים. קוד הכניסה נוצר בשמירה'} />
      {error && <Notice tone="warning">{error}</Notice>}

      <Section title="פרטים">
        <div className="ev-form">
          <Input label="שם האירוע" value={f.name} maxLength={EVENT_NAME_MAX} onChange={set('name')} placeholder="למשל: יום כיף כיתה ו2" />
          <div className="ev-form__row">
            <Input label="תאריך" type="date" value={f.date} onChange={set('date')} disabled={dateLocked} hint={dateLocked ? 'האירוע כבר התחיל, אי אפשר לשנות תאריך' : undefined} />
            <Input label="שעה (רשות)" type="time" value={f.time} onChange={set('time')} disabled={dateLocked} />
            <Field label="שפת התוכן">
              <select className="ui-input" value={f.language} onChange={set('language')}>
                {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </Field>
          </div>
        </div>
      </Section>

      {!editing && (
        <Section title="משחקים באירוע">
          {chosen.length > 0 ? (
            <RowList>
              {chosen.map((g, i) => (
                <ListRow key={gameKey(g)} icon={kindIcon(g.kind)} cover={g.cover} title={`${i + 1}. ${g.title || 'בלי שם'}`}
                  trailing={<>
                    <Badge tone="accent">{kindLabel(g.kind)}</Badge>
                    <MoveButtons onUp={() => move(i, -1)} onDown={() => move(i, 1)} upDisabled={i === 0} downDisabled={i === chosen.length - 1} />
                    <IconButton icon="trash" label={`הסרת ${g.title}`} size="sm" onClick={() => setChosen((l) => l.filter((_, j) => j !== i))} />
                  </>} />
              ))}
            </RowList>
          ) : <Notice>עוד לא נבחר משחק. אפשר לשמור בלי משחקים, והאירוע יישאר טיוטה.</Notice>}
          <div style={{ marginTop: 'var(--space-3)' }}>
            <Button variant="secondary" icon="plus" onClick={() => setPicker(true)} disabled={!free.length}>הוספת משחק</Button>
          </div>
        </Section>
      )}

      <Section title="רשות">
        <div className="ev-form">
          <Input label="מיקום" value={f.location} onChange={set('location')} placeholder="למשל: בית הספר, אולם" />
          <TextArea label="תיאור קצר" value={f.description} onChange={set('description')} rows={3} />
          <Field label="תמונת שער">
            <ImageUploadField id="event-cover" imageURL={f.coverImage} uploading={uploading} onUpload={onCover} height={140} />
          </Field>
        </div>
      </Section>

      <ActionBar>
        <Button variant="ghost" onClick={() => nav(editing ? `/quest-host?event=${eventId}` : '/quest-host')}>ביטול</Button>
        <Button icon="save" onClick={save} disabled={saving || uploading}>{saving ? 'שומר…' : editing ? 'שמירה' : 'יצירת אירוע'}</Button>
      </ActionBar>

      <Modal open={picker} title="בחירת משחק" onClose={() => setPicker(false)}>
        {free.length ? (
          <RowList>
            {free.map((g) => (
              <ListRow key={gameKey(g)} icon={kindIcon(g.kind)} cover={g.coverImageURL} title={g.title || 'בלי שם'}
                trailing={<Badge tone="accent">{kindLabel(g.kind)}</Badge>}
                onClick={() => { setChosen((l) => [...l, toChoice(g)]); setPicker(false); }} />
            ))}
          </RowList>
        ) : <Notice>כל המשחקים שלך כבר באירוע.</Notice>}
      </Modal>
    </>
  );
}

export const toChoice = (g) => ({ gameId: g.id, kind: g.kind, title: g.title || '', cover: g.coverImageURL || null });

export function errText(e) {
  const m = String(e?.message || e || '');
  if (/permission|PERMISSION_DENIED/i.test(m)) return 'אין הרשאה לשמור אירועים. כללי מסד הנתונים לאירועים עוד לא פורסמו.';
  return `משהו נכשל: ${m}`;
}
