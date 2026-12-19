import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AvatarPicker from '../components/AvatarPicker.jsx';
import AvatarBadge from '../components/AvatarBadge.jsx';
import { JoinHeading, JoinPinField, saveEventGuest } from '../components/JoinParts.jsx';
import { resolveJoinCode, joinEvent, myParticipant, watchPlay, eventRunRef, eventUploadsFolder } from '../data/index.js';
import { ensureGuestId } from '../auth/index.js';

// /join?code=123456 — the one place a guest enters a code. An event code leads to the event lobby:
// name and avatar once for the whole event, then the guest is sent to whichever game the host has
// on now, and back here between games. A code of a single game (from before events) goes straight
// to that game's join screen, as before.
const gameUrl = (kind, pin) => (kind === 'quest' ? `/quest?pin=${pin}` : `/play?pin=${pin}`);

function Card({ children }) {
  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      <div className="card pop-in" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'center' }}>
        {children}
      </div>
    </div>
  );
}

export default function EventJoin() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fromLink = searchParams.get('code') || '';
  const [code, setCode] = useState(fromLink);
  const [pin, setPin] = useState(undefined);         // pins/{code}: undefined = not looked up yet
  const [me, setMe] = useState(undefined);           // this guest in the event, null = not joined yet
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState({ type: 'emoji', value: '🦊' });
  const [play, setPlay] = useState(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Look the code up (typed codes once they have 6 digits).
  useEffect(() => {
    const c = code.trim();
    setPin(undefined); setMe(undefined); setError('');
    if (c.length !== 6) return undefined;
    let alive = true;
    (async () => {
      try {
        await ensureGuestId();
        const p = await resolveJoinCode(c);
        if (!alive) return;
        if (!p) { setPin(null); setError('לא נמצא אירוע עם הקוד הזה'); return; }
        if (p.kind !== 'event') { navigate(gameUrl(p.kind, c), { replace: true }); return; }
        setPin(p);
        setMe((await myParticipant(p.eventId)) || null);
      } catch (err) {
        console.error(err);
        if (alive) setError('אין חיבור כרגע, נסו שוב');
      }
    })();
    return () => { alive = false; };
  }, [code, navigate]);

  const eventId = pin?.eventId;
  useEffect(() => (eventId && me ? watchPlay(eventId, setPlay, () => setPlay(null)) : undefined), [eventId, me]);

  // A game is on: go to it.
  const cur = play?.currentSlot;
  const curSlot = cur ? play?.slots?.[cur] : null;
  useEffect(() => {
    if (!eventId || !me || !curSlot || curSlot.status !== 'active') return;
    navigate(gameUrl(curSlot.kind, eventRunRef(eventId, cur)));
  }, [eventId, me, cur, curSlot?.status, curSlot?.kind, navigate]);

  // Remember who this guest is, so each game's join screen skips straight in.
  useEffect(() => {
    if (eventId && me) saveEventGuest({ eventId, code: code.trim(), name: me.name, avatar: me.avatar || null });
  }, [eventId, me, code]);

  async function join(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError('');
    try {
      setMe(await joinEvent(eventId, { name, avatar }));
    } catch (err) {
      console.error(err);
      setError('ההצטרפות נכשלה, ייתכן שהאירוע הסתיים');
    } finally {
      setBusy(false);
    }
  }

  const title = pin?.title || play?.name;

  if (!pin || me === undefined) {
    return (
      <Card>
        <JoinHeading label="הצטרפות" />
        {(!fromLink || pin === null) && <JoinPinField pin={code} setPin={setCode} fromLink={false} />}
        {pin === undefined && code.trim().length === 6 && !error && <div className="dim">רגע…</div>}
        {error && <div style={{ color: 'var(--opt-0)' }}>{error}</div>}
      </Card>
    );
  }

  if (!me) {
    return (
      <Card>
        <JoinHeading label="הצטרפות לאירוע" title={title} />
        <AvatarBadge avatar={avatar} style={{ alignSelf: 'center' }} />
        <form onSubmit={join} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="input" placeholder="השם שלך" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} style={{ textAlign: 'center' }} />
          <AvatarPicker value={avatar} onChange={setAvatar} folder={pin?.ownerUid ? `${eventUploadsFolder(pin.ownerUid, pin.eventId)}/selfies` : undefined} pin={code.trim()} />
          {error && <div style={{ color: 'var(--opt-0)' }}>{error}</div>}
          <button className="btn" type="submit" disabled={busy || !name.trim()}>{busy ? 'רגע...' : 'הצטרפות'}</button>
          <JoinPinField pin={code} setPin={setCode} fromLink title={title} />
        </form>
      </Card>
    );
  }

  const ended = play?.status === 'ended';
  return (
    <Card>
      <JoinHeading label="אירוע" title={title} />
      <AvatarBadge avatar={me.avatar || avatar} size={64} style={{ alignSelf: 'center' }} />
      <div style={{ fontWeight: 700, fontSize: 20 }}>{me.name}</div>
      <div className="dim">{ended ? 'האירוע הסתיים. תודה שהשתתפת!' : 'מחכים שהמנחה יפעיל את המשחק הבא...'}</div>
    </Card>
  );
}
