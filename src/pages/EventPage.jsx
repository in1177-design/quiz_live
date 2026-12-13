import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActionBar, Badge, Button, IconButton, Leaderboard, LinkField, ListRow, Modal, MoveButtons, Notice, PageHeader, QRBlock, RowList, Section } from '../ui';
import {
  watchEvent, watchPlay, sortedSlots, effectiveStatus, canChangeSlot,
  addGameToEvent, removeGameFromEvent, reorderEventGames, endEvent, reopenEvent, archiveEvent, settleAutoEnd,
  readLegacyRun, attachLegacyRun, startEventGame, finishEventGame, eventRunRef,
} from '../data/index.js';
import { questRunRecord } from '../utils/questRun.js';
import { quizSessionRecord } from '../utils/quizSession.js';
import { runSummary } from '../utils/eventSummary.js';
import { useMyGames, gameKey, kindLabel, kindIcon } from '../utils/useMyGames.js';
import { toChoice, errText } from './EventForm.jsx';
import { statusView, eventWhen } from './MyEvents.jsx';

// One event: details, join code + QR, its games in order (add, remove, reorder while not started),
// start one game at a time (it runs inside the event, play/{eventId}/slots/{slotId}/run, on the
// existing host and player screens), end / reopen / archive.
const shortDate = (t) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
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
  // Old runs (before events) of the games in this event, by slot, so one can be attached.
  const [oldRuns, setOldRuns] = useState({});
  const oldKey = slots.map((s) => `${s.slotId}:${s.kind}:${allGames.find((x) => x.id === s.gameId && x.kind === s.kind)?.joinCode || ''}`).join(',');
  useEffect(() => {
    let alive = true;
    Promise.all(oldKey.split(',').filter(Boolean).map(async (k) => {
      const [slotId, kind, pin] = k.split(':');
      return [slotId, pin ? await readLegacyRun(kind, pin).catch(() => null) : null];
    })).then((pairs) => { if (alive) setOldRuns(Object.fromEntries(pairs)); });
    return () => { alive = false; };
  }, [oldKey]);
  const free = useMemo(() => allGames.filter((g) => !slots.some((s) => s.gameId === g.id && s.kind === g.kind)), [allGames, slots]);
  if (event === undefined) return <Notice>טוען…</Notice>;
  if (!event) return <Notice tone="warning">{error || 'האירוע לא נמצא'}</Notice>;

  const status = effectiveStatus(event);
  const closed = status === 'ended' || status === 'archived';
  const slotStatus = (id) => play?.slots?.[id]?.status || 'waiting';
  const joinUrl = `${window.location.origin}${window.location.pathname}#/join?code=${event.joinCode}`;
  const activeSlot = slots.find((s) => slotStatus(s.slotId) === 'active');
  const ended = slots.filter((s) => slotStatus(s.slotId) === 'ended');
  const hasPhotos = slots.some((s) => s.kind === 'quest' && play?.slots?.[s.slotId]?.run);
  const run = (fn) => async () => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(errText(e)); } setBusy(false); };
  const move = (i, d) => run(() => { const ids = slots.map((s) => s.slotId); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; return reorderEventGames(eventId, ids); });

  // The existing host screens, on an old join code or on a game inside this event (run ref).
  const openHost = (kind, pin) => {
    if (kind === 'quest') { nav(`/quest-host?pin=${pin}`); return; }
    localStorage.setItem('quiz_presenter_pin', pin);
    nav('/present');
  };

  const sub = [eventWhen(event), event.location].filter(Boolean).join(' · ');

  return (
    <>
      <PageHeader title={event.name || 'אירוע בלי שם'} subtitle={sub || undefined}>
        <Badge tone={statusView(event).tone}>{statusView(event).label}</Badge>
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
              const legacy = play?.slots?.[s.slotId]?.legacy;
              const old = st === 'waiting' ? oldRuns[s.slotId] : null;
              const ref = eventRunRef(eventId, s.slotId);
              const canStart = st === 'waiting' && !closed && !activeSlot && !!g;
              const start = run(async () => {
                await startEventGame(eventId, s.slotId, s.kind === 'quest' ? questRunRecord : (game) => quizSessionRecord(game));
                openHost(s.kind, ref);
              });
              return (
                <ListRow key={s.slotId} icon={kindIcon(s.kind)} cover={g?.coverImageURL} title={`${i + 1}. ${s.title || g?.title || 'בלי שם'}`}
                  subtitle={legacy ? `הופעל ${shortDate(play.slots[s.slotId].startedAt)} · הועתק מההפעלה הקודמת` : g ? undefined : 'המשחק המקורי נמחק'}
                  trailing={<>
                    <Badge tone="accent">{kindLabel(s.kind)}</Badge>
                    <Badge tone={SLOT_TONE[st]}>{SLOT_LABEL[st]}</Badge>
                    {editable && <MoveButtons onUp={move(i, -1)} onDown={move(i, 1)} upDisabled={busy || i === 0 || !canChangeSlot(event, slotStatus(slots[i - 1]?.slotId))} downDisabled={busy || i === slots.length - 1} />}
                    {canStart && <Button size="sm" icon="play" disabled={busy} onClick={start}>הפעלה</Button>}
                    {st === 'active' && <Button size="sm" icon="play" onClick={() => openHost(s.kind, ref)}>למסך המנחה</Button>}
                    {st === 'active' && <Button size="sm" variant="ghost" icon="stop" disabled={busy} onClick={run(() => finishEventGame(eventId, s.slotId, runSummary(s.kind, play?.slots?.[s.slotId]?.run)))}>סיום המשחק</Button>}
                    {st === 'ended' && !legacy && s.kind === 'quest' && <Button size="sm" variant="secondary" icon="image" onClick={() => nav(`/gallery?pin=${ref}`)}>גלריה</Button>}
                    {st === 'ended' && !legacy && <Button size="sm" variant="ghost" icon="trophy" onClick={() => openHost(s.kind, ref)}>תוצאות</Button>}
                    {old && <Button size="sm" variant="secondary" icon="download" disabled={busy} onClick={run(() => attachLegacyRun(eventId, s.slotId))}>{`צירוף ההפעלה מ-${shortDate(old.createdAt)}`}</Button>}
                    {legacy && s.kind === 'quest' && <Button size="sm" variant="secondary" icon="image" onClick={() => nav(`/gallery?pin=${legacy.pin}`)}>גלריה</Button>}
                    {legacy && <Button size="sm" variant="ghost" icon="trophy" onClick={() => openHost(s.kind, legacy.pin)}>תוצאות</Button>}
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

      {ended.length > 0 && (
        <Section title="סיכום">
          {ended.map((s) => {
            // Kept on finish; for a game attached from before events, built from its copied run.
            const sum = { ...runSummary(s.kind, play?.slots?.[s.slotId]?.run), ...(event.summary?.[s.slotId] || {}) };
            const line = [sum.players != null && (sum.players === 1 ? 'משתתף אחד' : `${sum.players} משתתפים`), sum.photos ? `${sum.photos} תמונות` : null].filter(Boolean).join(' · ');
            return (
              <div key={s.slotId} className="ev-sum">
                <div className="ev-sum__head"><b>{s.title || 'בלי שם'}</b>{line && <span>{line}</span>}</div>
                {sum.winners?.length ? <Leaderboard rows={sum.winners} bar={false} /> : <Notice>{s.kind === 'quest' ? 'המשחק היה בלי ניקוד.' : 'אין תוצאות.'}</Notice>}
              </div>
            );
          })}
          {hasPhotos && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <Button variant="secondary" icon="image" onClick={() => nav(`/quest-host?event=${eventId}&gallery=1`)}>גלריית האירוע</Button>
            </div>
          )}
        </Section>
      )}

      <Section title="קוד כניסה">
        <div className="ev-join">
          <QRBlock value={joinUrl} />
          <div className="ev-join__text">
            <div className="ev-join__code" dir="ltr">{event.joinCode}</div>
            <LinkField label="קישור הצטרפות" value={joinUrl} />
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
