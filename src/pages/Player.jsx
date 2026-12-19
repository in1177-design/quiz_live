import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import AvatarPicker from '../components/AvatarPicker.jsx';
import AvatarBadge from '../components/AvatarBadge.jsx';
import { useJoinTitle, JoinHeading, JoinPinField, eventGuestFor, useFollowEvent } from '../components/JoinParts.jsx';
import { generateId } from '../utils/ids.js';
import { calcPoints } from '../utils/scoring.js';
import { dbGet, dbSet, dbUpdate, dbWatch, sessionPath } from '../data/index.js';
import { ensureGuestId } from '../auth/index.js';

const SHAPES = ['▲', '◆', '●', '■'];

function PillTimer({ secondsLeft, totalSeconds }) {
  const pct = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
  const urgent = secondsLeft <= 5;
  return (
    <div style={{ position: 'relative', width: 200, height: 36, borderRadius: 18, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', inset: 0, width: `${pct * 100}%`,
        background: urgent ? 'var(--opt-0)' : 'linear-gradient(90deg, var(--accent), #22d3ee)',
        transition: 'width 1s linear',
      }} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'white', fontSize: 16 }}>
        {Math.ceil(secondsLeft)}
      </div>
    </div>
  );
}

function JoinScreen({ initialPin, onJoined }) {
  // A game inside an event: the guest already gave a name and avatar in the event lobby.
  const guest = eventGuestFor(initialPin);
  const [pin, setPin] = useState(initialPin || '');
  const [name, setName] = useState(guest?.name || '');
  const [avatar, setAvatar] = useState(guest?.avatar || { type: 'emoji', value: '🦊' });
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const title = useJoinTitle(sessionPath, 'quiz/title', pin, 'quizzes');

  useEffect(() => { if (guest) handleJoin(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function handleJoin(e) {
    e?.preventDefault();
    setError('');
    if (!pin.trim() || !name.trim()) return;
    setJoining(true);
    try {
      await ensureGuestId();
      const snap = await dbGet(sessionPath(pin.trim()));
      if (!snap.exists()) {
        setError(title ? 'החידון עוד לא התחיל, נסו שוב עוד רגע' : 'קוד לא נמצא, בדקו שוב');
        return;
      }
      const session = snap.val();
      if (session.status !== 'lobby') {
        setError('המשחק כבר התחיל, אי אפשר להצטרף כרגע');
        return;
      }
      const playerId = generateId();
      await dbSet(`${sessionPath(pin.trim())}/players/${playerId}`, {
        name: name.trim().slice(0, 24),
        avatar,
        score: 0,
        streak: 0,
        joinedAt: Date.now(),
      });
      const identity = { pin: pin.trim(), playerId, name: name.trim(), avatar };
      localStorage.setItem('quiz_player', JSON.stringify(identity));
      onJoined(identity);
    } catch (err) {
      console.error(err);
      setError('משהו השתבש, נסו שוב');
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="card pop-in" style={{ maxWidth: 400, width: '100%' }}>
      <div style={{ marginBottom: 16 }}><JoinHeading label="הצטרפות לחידון" title={title} /></div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <AvatarBadge avatar={avatar} />
      </div>
      <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <input
          className="input"
          placeholder="השם שלך"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
        />
        <AvatarPicker value={avatar} onChange={setAvatar} pin={pin.trim()} />
        {!(initialPin && title) && <JoinPinField pin={pin} setPin={setPin} fromLink={!!initialPin} title={title} />}
        {error && <div style={{ color: 'var(--opt-0)', textAlign: 'center' }}>{error}</div>}
        <button className="btn" type="submit" disabled={joining || !pin.trim() || !name.trim()}>
          {joining ? 'מצטרף/ת...' : '🚀 Start Playing'}
        </button>
        {initialPin && title && <JoinPinField pin={pin} setPin={setPin} fromLink title={title} />}
      </form>
    </div>
  );
}

function Waiting({ identity }) {
  return (
    <div className="card pop-in" style={{ textAlign: 'center', maxWidth: 360 }}>
      <div style={{ fontSize: 50, marginBottom: 10 }}>
        {identity.avatar?.type === 'photo' ? <img src={identity.avatar.value} alt="" style={{ width: 70, height: 70, borderRadius: 16, objectFit: 'cover' }} /> : identity.avatar?.value}
      </div>
      <div style={{ fontWeight: 700, fontSize: 20, marginBottom: 6 }}>{identity.name}</div>
      <div className="dim">מחכים שהמנחה יתחיל את המשחק...</div>
    </div>
  );
}

function QuestionButtons({ pin, identity, session }) {
  const currentIndex = session.currentIndex;
  const q = session.quiz.questions[currentIndex];
  const shapeStyle = session.quiz.answerButtonStyle === 'shape';
  const manualTimer = !!session.quiz.manualTimer;
  // The tile grid's left/right order mirrors for an LTR display language, so the layout matches
  // the presenter screen (which also mirrors) — the text itself stays Hebrew either way.
  const ltr = !!session.quiz.displayLanguage && session.quiz.displayLanguage !== 'he';
  const [secondsLeft, setSecondsLeft] = useState(q.timeLimit);
  const myAnswer = session.answers?.[currentIndex]?.[identity.playerId];

  useEffect(() => {
    if (manualTimer) return;
    const tick = () => setSecondsLeft(Math.max(0, q.timeLimit - (Date.now() - session.questionStartedAt) / 1000));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [currentIndex, session.questionStartedAt, q.timeLimit, manualTimer]);

  async function answer(optionIndex) {
    if (myAnswer || (!manualTimer && secondsLeft <= 0)) return;
    const elapsed = Date.now() - session.questionStartedAt;
    const correct = optionIndex === q.correctIndex;
    const me = session.players[identity.playerId];
    const streak = correct ? (me.streak || 0) + 1 : 0;
    const points = calcPoints(correct, elapsed, manualTimer ? Infinity : q.timeLimit, me.streak || 0);
    await dbUpdate(sessionPath(pin), {
      [`answers/${currentIndex}/${identity.playerId}`]: { optionIndex, answeredAt: Date.now(), correct, points },
      [`players/${identity.playerId}/score`]: (me.score || 0) + points,
      [`players/${identity.playerId}/streak`]: streak,
    });
  }

  if (myAnswer) {
    return (
      <div className="card pop-in" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 10 }}>✓</div>
        <div style={{ fontWeight: 700, fontSize: 20 }}>תשובה נרשמה</div>
        <div className="dim">ממתינים לשאר השחקנים...</div>
      </div>
    );
  }

  return (
    <div className="card pop-in" style={{ width: '100%', maxWidth: 480, padding: 24 }}>
      {!manualTimer && (
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <PillTimer secondsLeft={secondsLeft} totalSeconds={q.timeLimit} />
        </div>
      )}

      <div style={{ fontWeight: 700, fontSize: 18, textAlign: 'center', marginBottom: 16 }}>{q.text}</div>

      {(q.imageURL || session.quiz.coverImageURL) && (
        <img src={q.imageURL || session.quiz.coverImageURL} alt="" style={{ width: '100%', borderRadius: 16, display: 'block', marginBottom: 20, maxHeight: '32vh', objectFit: 'cover' }} />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%', direction: ltr ? 'ltr' : 'rtl' }}>
        {q.options.map((opt, i) => {
          if (shapeStyle) {
            return (
              <button
                key={i}
                onClick={() => answer(i)}
                disabled={!manualTimer && secondsLeft <= 0}
                style={{
                  aspectRatio: '1', border: 'none', borderRadius: 20, background: `var(--opt-${i})`,
                  fontSize: 48, color: 'white', cursor: 'pointer', boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                }}
              >
                {SHAPES[i]}
              </button>
            );
          }
          const badgeOnRight = i % 2 === 0;
          const badge = (
            <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0, color: 'white' }}>
              {i + 1}
            </div>
          );
          const text = <div style={{ flex: 1, minWidth: 0, textAlign: 'right', fontSize: 13, fontWeight: 700, color: 'white' }}>{opt}</div>;
          return (
            <button
              key={i}
              onClick={() => answer(i)}
              disabled={!manualTimer && secondsLeft <= 0}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, border: 'none', borderRadius: 16,
                background: `var(--opt-${i})`, minHeight: 70, padding: '12px 14px', cursor: 'pointer',
                boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
              }}
            >
              {badgeOnRight ? <>{badge}{text}</> : <>{text}{badge}</>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SlideView({ item, coverImageURL }) {
  const src = item?.imageURL || coverImageURL;
  const image = src ? (
    <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
  ) : null;

  if (item?.imageSize === 'full') {
    return (
      <div style={{ position: 'fixed', inset: 0, background: '#000' }}>{image}</div>
    );
  }

  return (
    <div className="card pop-in" style={{ width: '100%', maxWidth: 480, padding: 20 }}>
      <div style={{ width: '100%', aspectRatio: '1240 / 800', borderRadius: 16, overflow: 'hidden', background: 'var(--surface-strong)' }}>
        {image}
      </div>
    </div>
  );
}

function RevealResult({ identity, session }) {
  const q = session.quiz.questions[session.currentIndex];
  const myAnswer = session.answers?.[session.currentIndex]?.[identity.playerId];
  const me = session.players[identity.playerId];
  const correct = myAnswer?.correct;

  return (
    <div className="card pop-in" style={{ textAlign: 'center', maxWidth: 360 }}>
      {myAnswer ? (
        <>
          <div style={{ fontSize: 50, marginBottom: 10 }}>{correct ? '🎉' : '😬'}</div>
          <div style={{ fontWeight: 800, fontSize: 22, color: correct ? '#10b981' : '#ef4444', marginBottom: 6 }}>
            {correct ? 'נכון!' : 'לא נכון'}
          </div>
          {correct && <div className="dim" style={{ marginBottom: 10 }}>+{myAnswer.points} נקודות</div>}
        </>
      ) : (
        <div style={{ marginBottom: 10 }}>לא הספקת לענות</div>
      )}
      <div style={{ fontSize: 18 }}>סה"כ: <b>{me?.score || 0}</b> נקודות</div>
    </div>
  );
}

function FinalResult({ identity, session }) {
  const players = Object.entries(session.players || {}).map(([id, p]) => ({ id, ...p })).sort((a, b) => b.score - a.score);
  const rank = players.findIndex((p) => p.id === identity.playerId) + 1;
  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

  return (
    <div className="card pop-in" style={{ textAlign: 'center', maxWidth: 360 }}>
      <div style={{ fontSize: 50, marginBottom: 10 }}>{medal || '🏁'}</div>
      <div className="title" style={{ fontSize: 24, marginBottom: 6 }}>מקום {rank}</div>
      <div className="dim">מתוך {players.length} שחקנים</div>
      <div style={{ fontSize: 18, marginTop: 10 }}>סה"כ: <b>{players.find((p) => p.id === identity.playerId)?.score || 0}</b> נקודות</div>
    </div>
  );
}

function PlayerInner() {
  const [searchParams] = useSearchParams();
  const initialPin = searchParams.get('pin') || '';
  const [identity, setIdentity] = useState(null);
  const [session, setSession] = useState(null);
  const [restoring, setRestoring] = useState(true);
  useFollowEvent(identity?.pin || initialPin);

  useEffect(() => {
    const saved = localStorage.getItem('quiz_player');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!initialPin || initialPin === parsed.pin) {
        setIdentity(parsed);
        setRestoring(false);
        return;
      }
    }
    setIdentity(null);
    setRestoring(false);
  }, [initialPin]);

  useEffect(() => {
    if (!identity) return;
    return dbWatch(sessionPath(identity.pin), (snap) => setSession(snap.val()));
  }, [identity]);

  if (restoring) return null;

  if (!identity) {
    return (
      <div className="screen" style={{ justifyContent: 'center' }}>
        <JoinScreen initialPin={initialPin} onJoined={setIdentity} />
        <Link to="/" className="dim" style={{ marginTop: 20, textDecoration: 'none' }}>← חזרה</Link>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="screen" style={{ justifyContent: 'center' }}>
        <Waiting identity={identity} />
      </div>
    );
  }

  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      {session.status === 'lobby' && <Waiting identity={identity} />}
      {session.status === 'question' && <QuestionButtons pin={identity.pin} identity={identity} session={session} />}
      {session.status === 'slide' && <SlideView item={session.quiz.questions[session.currentIndex]} coverImageURL={session.quiz.coverImageURL} />}
      {session.status === 'reveal' && <RevealResult identity={identity} session={session} />}
      {session.status === 'final' && <FinalResult identity={identity} session={session} />}
      {session.status === 'closing' && <SlideView item={session.quiz.closingSlide} coverImageURL={session.quiz.coverImageURL} />}
      {session.status === 'paused' && (
        <div className="card pop-in" style={{ textAlign: 'center', maxWidth: 360 }}>
          <div style={{ fontSize: 44, marginBottom: 10 }}>⏸️</div>
          <div style={{ fontWeight: 700, fontSize: 20 }}>הפסקה קצרה</div>
          <div className="dim">נחזור לחידון בעוד רגע...</div>
        </div>
      )}
    </div>
  );
}

export default function Player() {
  return <PlayerInner />;
}
