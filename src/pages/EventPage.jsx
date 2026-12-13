import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActionBar, Badge, Button, IconButton, LinkField, ListRow, Modal, MoveButtons, Notice, PageHeader, QRBlock, RowList, Section } from '../ui';
import {
  watchEvent, watchPlay, sortedSlots, effectiveStatus, canChangeSlot,
  addGameToEvent, removeGameFromEvent, reorderEventGames, endEvent, reopenEvent, archiveEvent, settleAutoEnd,
} from '../data/index.js';
import { useMyGames, gameKey, kindLabel, kindIcon } from '../utils/useMyGames.js';
import { toChoice, errText } from './EventForm.jsx';
import { EVENT_STATUS_LABEL, EVENT_STATUS_TONE, eventWhen } from './MyEvents.jsx';

// One event: details, join code + QR, its games in order (add, remove, reorder while not started),
// end / reopen / archive. Starting a game from here comes in the next stage.
const SLOT_LABEL = { waiting: 'ממתין', active: 'פעיל', ended: 'הסתיים' };
const SLOT_TONE = { waiting: 'neutral', active: 'success', ended: 'neutral' };

export default function EventPage({ eventId }) {
  const nav = useNavigate();
  const allGames = useMyGames();
  const [event, setEvent] = useState(undefined);
  const [play, setPlay] = useState(null);
  const [error, setError] = useState('');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => watchEvent(eventId, setEvent, (e) => { setError(errText(e)); setEvent(null); }), [eventId]);
  useEffect(() => watchPlay(eventId, setPlay, () => setPlay(null)), [eventId]);
  useEffect(() => { if (event?.status === 'live') settleAutoEnd(eventId).catch(() => {}); }, [event?.status, event?.autoEndAt]);

  const slots = useMemo(() => sortedSlots(event), [event]);
  const free = useMemo(() => allGames.filter((g) => !slots.some((s) => s.gameId === g.id && s.kind === g.kind)), [allGames, slots]);
  if (event === undefined) return <Notice>טוען…</Notice>;
  if (!event) return <Notice tone="warning">{error || 'האירוע לא נמצא'}</Notice>;

  const status = effectiveStatus(event);
  const closed = status === 'ended' || status === 'archived';
  const slotStatus = (id) => play?.slots?.[id]?.status || 'waiting';
  const joinUrl = `${window.location.origin}${window.location.pathname}#/play?pin=${event.joinCode}`;
  const run = (fn) => async () => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(errText(e)); } setBusy(false); };
  const move = (i, d) => run(() => { const ids = slots.map((s) => s.slotId); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; return reorderEventGames(eventId, ids); });

  const sub = [eventWhen(event), event.location].filter(Boolean).join(' · ');

  return (
    <>
      <PageHeader title={event.name || 'אירוע בלי שם'} subtitle={sub || undefined}>
        <Badge tone={EVENT_STATUS_TONE[status]}>{EVENT_STATUS_LABEL[status]}</Badge>
      </PageHeader>
      {error && <Notice tone="warning">{error}</Notice>}
      {event.coverImage && <img className="ev-cover" src={event.coverImage} alt="" />}
      {event.description && <p className="ev-desc">{event.description}</p>}

      <Section title="משחקים באירוע">
        {slots.length > 0 ? (
          <RowList>
            {slots.map((s, i) => {
              const st = slotStatus(s.slotId);
              const g = allGames.find((x) => x.id === s.gameId && x.kind === s.kind);
              const editable = canChangeSlot(event, st);
              return (
                <ListRow key={s.slotId} icon={kindIcon(s.kind)} cover={g?.coverImageURL} title={`${i + 1}. ${s.title || g?.title || 'בלי שם'}`}
                  subtitle={g ? undefined : 'המשחק המקורי נמחק'}
                  trailing={<>
                    <Badge tone="accent">{kindLabel(s.kind)}</Badge>
                    <Badge tone={SLOT_TONE[st]}>{SLOT_LABEL[st]}</Badge>
                    {editable && <MoveButtons onUp={move(i, -1)} onDown={move(i, 1)} upDisabled={busy || i === 0 || !canChangeSlot(event, slotStatus(slots[i - 1]?.slotId))} downDisabled={busy || i === slots.length - 1} />}
                    {editable && <IconButton icon="trash" label={`הסרת ${s.title}`} size="sm" disabled={busy} onClick={run(() => removeGameFromEvent(eventId, s.slotId))} />}
                  </>} />
              );
            })}
          </RowList>
        ) : <Notice>אין עדיין משחקים. האירוע נשאר טיוטה עד שיהיו תאריך ומשחק אחד לפחות.</Notice>}
        {!closed && (
          <div style={{ marginTop: 'var(--space-3)' }}>
            <Button variant="secondary" icon="plus" disabled={busy || !free.length} onClick={() => setPicker(true)}>הוספת משחק</Button>
          </div>
        )}
      </Section>

      <Section title="קוד כניסה">
        <div className="ev-join">
          <QRBlock value={joinUrl} />
          <div className="ev-join__text">
            <div className="ev-join__code" dir="ltr">{event.joinCode}</div>
            <LinkField label="קישור הצטרפות" value={joinUrl} />
            <Notice>הצטרפות משתתפים לפי קוד האירוע תעבוד בשלב הבא.</Notice>
          </div>
        </div>
      </Section>

      <ActionBar>
        <Button variant="ghost" icon="edit" onClick={() => nav(`/quest-host?event=${eventId}&edit=1`)}>עריכת פרטים</Button>
        {status === 'archived' ? (
          <Button variant="secondary" icon="undo" disabled={busy} onClick={run(() => archiveEvent(eventId, false))}>החזרה מהארכיון</Button>
        ) : status === 'ended' ? (
          <>
            <Button variant="ghost" icon="box" disabled={busy} onClick={run(() => archiveEvent(eventId, true))}>לארכיון</Button>
            <Button variant="secondary" icon="refresh" disabled={busy} onClick={run(() => reopenEvent(eventId))}>פתיחה מחדש</Button>
          </>
        ) : (
          <>
            {status !== 'live' && <Button variant="ghost" icon="box" disabled={busy} onClick={run(() => archiveEvent(eventId, true))}>לארכיון</Button>}
            {status === 'live' && <Button variant="danger" icon="stop" disabled={busy} onClick={run(() => endEvent(eventId))}>סיום אירוע</Button>}
          </>
        )}
      </ActionBar>

      <Modal open={picker} title="הוספת משחק" onClose={() => setPicker(false)}>
        <RowList>
          {free.map((g) => (
            <ListRow key={gameKey(g)} icon={kindIcon(g.kind)} cover={g.coverImageURL} title={g.title || 'בלי שם'}
              trailing={<Badge tone="accent">{kindLabel(g.kind)}</Badge>}
              onClick={() => { setPicker(false); run(() => addGameToEvent(eventId, toChoice(g)))(); }} />
          ))}
        </RowList>
      </Modal>
    </>
  );
}
