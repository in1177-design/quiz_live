import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ref, onValue, update, set } from 'firebase/database';
import { db } from '../firebase.js';
import { uploadQuestPhoto } from '../utils/questPhoto.js';
import QuestWinners from '../components/QuestWinners.jsx';
import { Icon, Medal } from '../components/QuestIcons.jsx';

const inl = { display: 'inline-flex', alignItems: 'center', gap: 6 };
import {
  galleryVisible, galleryScope, runPhotos, questSettings, runTasks, photoStages,
  VOTE_CATEGORIES, VOTES_PER_CATEGORY, photoKey, votingOpen, voteCounts, stagePath,
  scoreRanking, winnersProps, ANNOUNCE_FIELDS,
} from '../utils/questRun.js';

// The photo gallery of a run (/#/gallery?pin=...), mobile first: the photos grouped by task (one
// section per photo stage), each with its caption and the team that took it. Players see only
// their own team's photos until the host reveals the gallery; then they vote (😂 / ⭐) and the host
// announces the winners. /#/gallery?demo=1 shows the same screen with sample teams, photos and
// votes; nothing is read from or written to the database.

// The player on this device (set when joining from /#/quest), if it's for this run.
function myIdentity(pin) {
  try {
    const id = JSON.parse(localStorage.getItem('quest_identity') || 'null');
    return id && id.pin === pin ? id : null;
  } catch {
    return null;
  }
}

// ---- Demo data ------------------------------------------------------------------------------
// Photos: whatever images are in the local folder demo-photos (next to package.json, not in git),
// served by the dev server only (see vite.config.js); without any, drawn placeholders.
let DEMO_FILES = [];
const demoFilesReady = (import.meta.env.DEV ? fetch('/__demo-photos/').then((r) => (r.ok ? r.json() : [])) : Promise.resolve([]))
  .then((names) => { DEMO_FILES = (names || []).map((n) => `/__demo-photos/${encodeURIComponent(n)}`); })
  .catch(() => {});
function placeholderPhoto(color, label) {
  const c = document.createElement('canvas');
  c.width = 600; c.height = 600;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 600, 600);
  g.addColorStop(0, color); g.addColorStop(1, '#1a1531');
  x.fillStyle = g; x.fillRect(0, 0, 600, 600);
  x.font = 'bold 52px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,0.85)';
  
  return c.toDataURL('image/jpeg', 0.8);
}
const DEMO_GROUPS = [
  { id: 'g1', name: 'האריות', color: '#ef4444' },
  { id: 'g2', name: 'הדולפינים', color: '#3b82f6' },
  { id: 'g3', name: 'הנשרים', color: '#f59e0b' },
  { id: 'g4', name: 'הצבאים', color: '#10b981' },
];
const DEMO_TASKS = [
  { id: 't1', text: 'צלמו את הנוף הכי יפה שמצאתם', captions: ['וואו איזה נוף', 'שווה את ההליכה', 'גלויה מושלמת', 'עוצר נשימה'] },
  { id: 't2', text: 'צלמו מקום שהייתם רוצים לגור בו', captions: ['הבית החדש שלנו', 'מי מצטרף?', 'פה בונים צריף', 'שכנים של הדגים'] },
  { id: 't3', text: 'צלמו משהו מסתורי', captions: ['מה מסתתר שם?', 'אף אחד לא יודע', 'חשוד מאוד', 'סוד!'] },
];
const DEMO_ME = { playerId: 'me', groupId: 'g1', name: 'את' };

function buildDemoRun() {
  const progress = {};
  let n = 0;
  DEMO_GROUPS.forEach((g, gi) => {
    progress[g.id] = {};
    DEMO_TASKS.forEach((t, ti) => {
      if (ti === 2 && gi === 3) return; // one team hasn't sent this one yet
      n += 1;
      const url = DEMO_FILES.length ? DEMO_FILES[(n - 1) % DEMO_FILES.length] : placeholderPhoto(g.color, g.name);
      progress[g.id][t.id] = { s: { [`${t.id}p`]: { photo: { photoURL: url, previewURL: url, caption: t.captions[gi], playerName: 'דוגמה', at: 1000 + ti * 10 + gi } } } };
    });
  });
  const run = {
    quest: {
      title: 'הדמיה · גלריית הפעילות',
      settings: { galleryReveal: 'end' },
      groups: DEMO_GROUPS,
      tasks: DEMO_TASKS.map((t) => ({ id: t.id, kind: 'stages', stages: [{ id: `${t.id}p`, type: 'photo', text: t.text }] })),
    },
    status: 'ended',
    galleryRevealed: true,
    progress,
    votes: {},
  };
  // Simulated votes of 10 other kids: each picks up to 3 photos per category, never their own team's.
  const photos = runPhotos(run);
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let k = 0; k < 10; k += 1) {
    const group = DEMO_GROUPS[k % DEMO_GROUPS.length].id;
    const pool = photos.filter((p) => p.groupId !== group);
    const v = {};
    VOTE_CATEGORIES.forEach((c, ci) => {
      v[c.id] = {};
      for (let j = 0; j < VOTES_PER_CATEGORY; j += 1) {
        // Bias towards a few photos so there are clear winners.
        const idx = Math.floor((rnd() ** (ci ? 2 : 1.6)) * pool.length);
        v[c.id][photoKey(pool[(idx + ci * 3) % pool.length])] = true;
      }
    });
    run.votes[`kid${k}`] = v;
  }
  return run;
}

// A gold medal with the category icon (funny / best) in the corner of a winning photo.
// cats: the category ids this photo won. Only the share page passes them.
export function WinBadge({ cats, size = 30 }) {
  if (!cats?.length) return null;
  return (
    <span style={{ position: 'absolute', top: 8, insetInlineStart: 8, display: 'flex', gap: 4, alignItems: 'center', padding: '3px 8px 3px 3px', borderRadius: 999, background: 'rgba(11,15,43,0.72)', backdropFilter: 'blur(4px)' }}>
      <Medal place={1} size={size} />
      {cats.map((c) => <Icon key={c} name={c} size={size * 0.6} color="#FFD84D" />)}
    </span>
  );
}

// ---- Voting buttons -------------------------------------------------------------------------
// 😂 / ⭐ for one photo. counts are shown only when showCounts (the host, or after the announcement).
function VoteButtons({ p, vote, dark, big }) {
  if (!vote) return null; // the share page has no voting
  const key = photoKey(p);
  const { mine, counts, canVote, remaining, showCounts, onToggle } = vote;
  const own = vote.myGroupId && p.groupId === vote.myGroupId;
  if (!canVote && !showCounts) return null;
  return (
    <div style={{ display: 'flex', gap: big ? 10 : 8, alignItems: 'center', width: big ? '100%' : undefined }}>
      {VOTE_CATEGORIES.map((c) => {
        const active = !!mine?.[c.id]?.[key];
        const n = counts[key]?.[c.id] || 0;
        const disabled = !canVote || own || (!active && remaining[c.id] <= 0);
        return (
          <button
            key={c.id}
            type="button"
            disabled={disabled}
            onClick={(e) => { e.stopPropagation(); onToggle(p, c.id, active); }}
            title={own ? 'אי אפשר להצביע לקבוצה שלכם' : c.label}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flex: 1, minHeight: big ? 52 : 44, padding: '6px 10px', borderRadius: big ? 16 : 12, fontSize: big ? 16 : 15, fontWeight: 800, touchAction: 'manipulation',
              cursor: disabled ? 'default' : 'pointer', color: dark ? 'white' : 'var(--text)',
              border: `1.5px solid ${active ? '#f59e0b' : 'var(--border)'}`,
              background: active ? 'rgba(245,158,11,0.25)' : (dark ? 'rgba(255,255,255,0.1)' : 'var(--surface-strong)'),
              opacity: disabled && !active && !showCounts ? 0.4 : 1,
            }}
          >
            <Icon name={c.id} size={big ? 22 : 20} color={active ? '#FFD84D' : 'currentColor'} />
            {big && <span style={{ fontSize: 14 }}>{c.label}</span>}
            {showCounts && <span style={{ fontSize: 14 }}>{n}</span>}
          </button>
        );
      })}
      {/* With scoring, the host sees the points this photo's votes add to its team. */}
      {vote.votePoints > 0 && (() => {
        const total = VOTE_CATEGORIES.reduce((sum, c) => sum + (counts[key]?.[c.id] || 0), 0);
        return <span style={{ fontSize: 14, fontWeight: 800, color: '#FFD84D', whiteSpace: 'nowrap' }}>+{total * vote.votePoints} נק׳</span>;
      })()}
    </div>
  );
}

// ---- Full-screen viewer ---------------------------------------------------------------------
export function Viewer({ photos, startIndex, onClose, vote, badges }) {
  const [i, setI] = useState(startIndex);
  const [playing, setPlaying] = useState(false);
  const touch = useRef(null);
  const n = photos.length;
  const go = (d) => setI((x) => (x + d + n) % n);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') go(1);
      if (e.key === 'ArrowRight') go(-1);
      if (e.key === ' ') setPlaying((p) => !p);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => go(1), 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, n]);

  const p = photos[Math.min(i, n - 1)];
  if (!p) return null;
  const navBtn = { position: 'absolute', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.35)', border: 'none', color: 'white', fontSize: 30, width: 48, height: 48, borderRadius: '50%', cursor: 'pointer' };
  const smallBtn = { padding: '8px 14px', fontSize: 14, textDecoration: 'none' };

  // Swipe: in a right-to-left app the next photo comes from the left, so a swipe to the right
  // (finger moving left → right) goes forward, like the ‹ button on the left.
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 50) go(dx > 0 ? 1 : -1);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, height: '100dvh', zIndex: 1000, background: 'black', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'max(10px, env(safe-area-inset-top)) 14px 10px', color: 'white' }}>
        <span className="dim" dir="ltr" style={{ fontSize: 14 }}>{i + 1} / {n}</span>
        <button type="button" onClick={onClose} title="סגירה" style={{ background: 'rgba(255,255,255,0.12)', border: 'none', color: 'white', width: 40, height: 40, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" /></button>
      </div>
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
        <div style={{ position: 'relative', display: 'flex', maxWidth: '100%', maxHeight: '100%' }}>
          <img src={p.photoURL} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          <WinBadge cats={badges?.[photoKey(p)]} size={36} />
        </div>
        {n > 1 && <button type="button" onClick={() => go(-1)} style={{ ...navBtn, right: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="הקודמת"><Icon name="chevronRight" size={26} /></button>}
        {n > 1 && <button type="button" onClick={() => go(1)} style={{ ...navBtn, left: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="הבאה"><Icon name="chevronLeft" size={26} /></button>}
      </div>
      <div style={{ padding: '12px 16px max(18px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 10, color: 'white', textAlign: 'right', background: 'linear-gradient(to top, #0b0818, rgba(11,8,24,0.85))' }}>
        {p.caption && <div style={{ fontWeight: 800, fontSize: 20 }}>“{p.caption}”</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, fontSize: 14, padding: '3px 12px', borderRadius: 999, background: p.group?.color || 'var(--accent)' }}>{p.group?.name}</span>
          <span style={{ fontSize: 14, opacity: 0.75 }}>{p.stage?.text}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
          {vote !== null && <VoteButtons p={p} vote={vote} dark big />}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end' }}>
          <a className="btn btn-secondary" href={p.photoURL} target="_blank" rel="noreferrer" download style={{ ...smallBtn, ...inl }} title="הורדה"><Icon name="download" /></a>
          {n > 1 && <button type="button" className="btn btn-secondary" onClick={() => setPlaying((x) => !x)} style={{ ...smallBtn, ...inl }}>{playing ? <Icon name="pause" /> : <><Icon name="play" size={16} /> מצגת</>}</button>}
        </div>
      </div>
    </div>
  );
}

// One photo in the grid: the photo, the team's caption, the team, and the vote buttons.
// onReplace (own team's photo, while the run is going): pick another photo in its place.
export function PhotoCard({ p, onOpen, vote, onReplace, replacing, wide, num, aspect, hideVotes, badges }) {
  return (
    <div style={{ borderRadius: 18, overflow: 'hidden', background: 'var(--surface)', textAlign: 'right', display: 'flex', flexDirection: 'column', boxShadow: `inset 0 -3px 0 ${p.group?.color || 'transparent'}` }}>
      <button type="button" onClick={onOpen} style={{ padding: 0, border: 'none', background: 'none', cursor: 'pointer', display: 'block', position: 'relative', width: '100%' }}>
        {num != null && <span style={{ position: 'absolute', top: 8, right: 8, minWidth: 24, height: 24, borderRadius: 12, padding: '0 6px', background: p.group?.color || 'var(--accent)', color: 'white', fontSize: 13, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,255,255,0.9)' }}>{num}</span>}
        <img src={p.previewURL || p.photoURL} alt="" loading="lazy" style={{ width: '100%', aspectRatio: aspect || (wide ? '4 / 3' : '4 / 5'), objectFit: 'cover', display: 'block' }} />
        <WinBadge cats={badges} />
      </button>
      <div style={{ padding: '10px 10px 12px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
        {p.caption && (
          <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{p.caption}</div>
        )}
        {hideVotes && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: p.group?.color || 'var(--accent)', flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.group?.name}</span>
          </div>
        )}
        {!hideVotes && <VoteButtons p={p} vote={vote} />}
        {onReplace && (
          <label className="btn btn-secondary" style={{ ...inl, justifyContent: 'center', padding: '7px 10px', fontSize: 14, cursor: replacing ? 'default' : 'pointer', opacity: replacing ? 0.6 : 1 }}>
            <Icon name="refresh" size={15} /> {replacing ? 'מעלה...' : 'החלפת תמונה'}
            <input type="file" accept="image/*" disabled={replacing} style={{ display: 'none' }}
              onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) onReplace(f); }} />
          </label>
        )}
      </div>
    </div>
  );
}

export default function QuestGallery() {
  const [searchParams] = useSearchParams();
  const demo = searchParams.get('demo') === '1';
  const pin = demo ? '' : (searchParams.get('pin') || '');
  const [demoRun, setDemoRun] = useState(null);
  useEffect(() => {
    if (!demo) return;
    demoFilesReady.then(() => setDemoRun(buildDemoRun()));
  }, [demo]);
  const [demoHost, setDemoHost] = useState(false); // demo: look as the host instead of as a kid
  const [liveRun, setRun] = useState(undefined);
  const [groupFilter, setGroupFilter] = useState('all');
  const [viewIndex, setViewIndex] = useState(null);
  const [showWinners, setShowWinners] = useState(false);
  const [replacingKey, setReplacingKey] = useState(null);
  const [replaceError, setReplaceError] = useState('');
  const run = demo ? (demoRun || undefined) : liveRun;
  const counts = useMemo(() => voteCounts(run), [run]);
  // The announcement opens the winners on every participant's phone, even if they are in the gallery.
  const announcedNow = !!run?.votesRevealed;
  const seenAnnounce = useRef(null);
  useEffect(() => {
    if (!run) return;
    if (seenAnnounce.current === false && announcedNow && !demo) setShowWinners(true);
    seenAnnounce.current = announcedNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcedNow, !!run]);

  useEffect(() => {
    if (!pin) return undefined;
    return onValue(ref(db, `questRuns/${pin}`), (snap) => setRun(snap.val()), (err) => { console.error(err); setRun(null); });
  }, [pin]);

  if (!pin && !demo) return <div className="screen"><div className="card">חסר קוד פעילות בכתובת.</div></div>;
  if (run === undefined) return <div className="screen"><div className="dim">טוען...</div></div>;
  if (!run) {
    return (
      <div className="screen" style={{ justifyContent: 'center' }}>
        <div className="card" style={{ textAlign: 'center', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="title" style={{ fontSize: 24, ...inl, justifyContent: 'center' }}><Icon name="image" size={24} /> הגלריה</div>
          <div className="dim">הפעילות עוד לא הופעלה, אז אין תמונות.</div>
          {sessionStorage.getItem('quiz_admin_ok') === '1' && <Link to="/admin" className="btn btn-secondary" style={{ textDecoration: 'none' }}>חזרה לניהול</Link>}
        </div>
      </div>
    );
  }

  // The host (already logged in to admin on this device) can always look; players wait for the reveal.
  const isHost = demo ? demoHost : sessionStorage.getItem('quiz_admin_ok') === '1';
  const me = demo ? (demoHost ? null : DEMO_ME) : myIdentity(pin);
  const ownGroupId = me?.groupId || null;
  const scope = demo ? 'all' : galleryScope(run, { isHost, groupId: ownGroupId });
  if (scope === 'none') {
    return (
      <div className="screen" style={{ justifyContent: 'center' }}>
        <div className="card" style={{ textAlign: 'center', maxWidth: 420 }}>
          <div className="title" style={{ fontSize: 26, ...inl, justifyContent: 'center' }}><Icon name="image" size={26} /> הגלריה</div>
          <div className="dim" style={{ marginTop: 10 }}>הגלריה תיחשף בסוף הפעילות</div>
          {me && <Link to={`/quest?pin=${pin}`} className="btn btn-secondary" style={{ ...inl, justifyContent: 'center', textDecoration: 'none', marginTop: 14 }}><Icon name="chevronRight" /> חזרה</Link>}
        </div>
      </div>
    );
  }

  const groups = run.quest?.groups || [];
  const groupOrder = (id) => groups.findIndex((g) => g.id === id);
  const allPhotos = runPhotos(run);
  const effectiveGroup = scope === 'own' ? ownGroupId : groupFilter;
  const shown = allPhotos.filter((p) => effectiveGroup === 'all' || p.groupId === effectiveGroup);

  // ---- Voting ----
  const open = votingOpen(run);
  const revealed = !!run.votesRevealed;
  const mine = me ? (run.votes?.[me.playerId] || {}) : {};
  const used = (cat) => Object.keys(mine[cat] || {}).length;
  const remaining = Object.fromEntries(VOTE_CATEGORIES.map((c) => [c.id, VOTES_PER_CATEGORY - used(c.id)]));
  const canVote = !!me && !isHost && open && !revealed;
  // A player can swap their own team's photo while the run is going (keeps the caption).
  const canReplace = (p) => !demo && !!me && !isHost && run.status === 'running' && p.groupId === me.groupId;
  async function replacePhoto(p, file) {
    const key = photoKey(p);
    setReplaceError('');
    setReplacingKey(key);
    try {
      const urls = await uploadQuestPhoto({ pin, groupId: p.groupId, taskId: p.taskId, stageId: p.stageId, file });
      await update(ref(db, `questRuns/${pin}/${stagePath(p.groupId, p.taskId, p.stageId)}/photo`), { ...urls, playerId: me.playerId, playerName: me.name, at: Date.now() });
    } catch (err) {
      console.error(err);
      setReplaceError('החלפת התמונה נכשלה, נסו שוב');
    } finally {
      setReplacingKey(null);
    }
  }
  async function onToggle(p, cat, active) {
    const key = photoKey(p);
    if (demo) {
      setDemoRun((r) => {
        const v = { ...(r.votes || {}) };
        const m = { ...(v[me.playerId] || {}) };
        const c = { ...(m[cat] || {}) };
        if (active) delete c[key]; else c[key] = true;
        m[cat] = c; v[me.playerId] = m;
        return { ...r, votes: v };
      });
      return;
    }
    try {
      await set(ref(db, `questRuns/${pin}/votes/${me.playerId}/${cat}/${key}`), active ? null : true);
    } catch (err) {
      console.error(err);
      alert('ההצבעה לא נשמרה, נסו שוב');
    }
  }
  const qs = questSettings(run.quest);
  const votePoints = isHost && qs.scoring ? qs.points.vote : 0;
  const vote = { mine, counts, canVote, remaining, showCounts: isHost || revealed, onToggle, myGroupId: ownGroupId, votePoints };
  const setRunFields = (fields) => (demo ? setDemoRun((r) => ({ ...r, ...fields })) : update(ref(db, `questRuns/${pin}`), fields));
  function announce() {
    if (!revealed) setRunFields(ANNOUNCE_FIELDS);
    setShowWinners(true);
  }

  // One section per photo stage, in task order; inside, the teams in their order.
  const sections = [];
  runTasks(run).forEach((task, ti) => {
    photoStages(task).forEach((stage) => {
      const photos = shown.filter((p) => p.taskId === task.id && p.stageId === stage.id).sort((a, b) => groupOrder(a.groupId) - groupOrder(b.groupId));
      if (photos.length) sections.push({ key: `${task.id}-${stage.id}`, n: ti + 1, title: stage.text, photos });
    });
  });
  const flat = sections.flatMap((s) => s.photos);
  const chip = (active, color) => ({ flexShrink: 0, border: `1px solid ${color || 'var(--border)'}`, borderRadius: 999, padding: '7px 14px', fontWeight: 600, fontSize: 14, cursor: 'pointer', background: active ? (color || 'var(--accent)') : 'var(--surface)', color: 'var(--text)', whiteSpace: 'nowrap' });
  const banner = (bg, border, color) => ({ background: bg, border: `1px solid ${border}`, color, borderRadius: 14, padding: '10px 14px', fontSize: 14, fontWeight: 700, textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 4 });

  return (
    <div className="screen" style={{ padding: '16px 12px max(40px, env(safe-area-inset-bottom))' }}>
      <div style={{ width: '100%', maxWidth: 1100, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {demo && (
          <div style={{ ...banner('rgba(245,158,11,0.12)', '#f59e0b', '#fbbf24'), flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ flex: 1, minWidth: 160 }}>הדמיה · {demoHost ? 'את רואה כמו המנחה' : 'את משתתפת בקבוצת האריות'}</span>
            <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} onClick={() => setDemoHost((h) => !h)}><span style={inl}>{demoHost ? <><Icon name="user" size={15} /> תצוגת ילד</> : <><Icon name="presenter" size={15} /> תצוגת מנחה</>}</span></button>
            <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} onClick={() => { setDemoRun(buildDemoRun()); setShowWinners(false); }}><span style={inl}><Icon name="refresh" size={14} /> איפוס</span></button>
          </div>
        )}

        {/* A player who came here mid-quest goes back to their task. RTL: back points right. */}
        {!demo && me && !isHost && (
          <Link to={`/quest?pin=${pin}`} className="btn btn-secondary" style={{ ...inl, alignSelf: 'flex-start', textDecoration: 'none' }}>
            <Icon name="chevronRight" /> {run.status === 'running' ? 'חזרה למשימה' : 'חזרה'}
          </Link>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="title" style={{ fontSize: 24, flex: 1, minWidth: 180, textAlign: 'right', ...inl, gap: 10 }}><Icon name="image" size={24} /> {run.quest?.title}</div>
          {flat.length > 0 && <button className="btn btn-secondary" onClick={() => setViewIndex(0)} style={{ padding: '9px 16px', fontSize: 15, ...inl }}><Icon name="play" size={16} /> מצגת</button>}
        </div>

        {/* Voting status, for the kids. */}
        {!isHost && me && open && !revealed && (
          <div style={{ ...banner('#2a1a4d', 'var(--accent)', 'var(--text)'), position: 'sticky', top: 0, zIndex: 20, boxShadow: '0 6px 16px rgba(0,0,0,0.4)' }}>
            <span style={{ fontSize: 16, ...inl }}><Icon name="ballot" /> ההצבעה פתוחה! בחרו את התמונות של הקבוצות האחרות</span>
            <span className="dim" style={{ fontWeight: 600, ...inl, gap: 12, flexWrap: 'wrap' }}>נשארו לך: {VOTE_CATEGORIES.map((c) => <span key={c.id} style={{ ...inl, gap: 4 }}><Icon name={c.id} size={15} /> {c.label} {remaining[c.id]}</span>)}</span>
          </div>
        )}
        {!isHost && galleryVisible(run) && !open && !revealed && <div style={banner('var(--surface)', 'var(--border)', 'var(--text)')}><span style={inl}><Icon name="ballot" /> ההצבעה נסגרה. מחכים להכרזה על המנצחים...</span></div>}
        {revealed && (
          <button type="button" className="btn" onClick={() => setShowWinners(true)} style={{ fontSize: 17, ...inl, justifyContent: 'center' }}><Icon name="trophy" /> המנצחים הוכרזו! לצפייה</button>
        )}

        {/* Host controls. */}
        {isHost && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {!demo && questSettings(run.quest).galleryReveal === 'end' && (
              <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ galleryRevealed: !run.galleryRevealed })}>
                {run.galleryRevealed ? <><Icon name="eyeOff" /> הסתרה מהמשתתפים</> : <><Icon name="eye" /> חשיפה למשתתפים</>}
              </button>
            )}
            {galleryVisible(run) && !revealed && (
              <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ votingOpen: !open })}>{open ? <><Icon name="pause" /> סגירת ההצבעה</> : <><Icon name="ballot" /> פתיחת ההצבעה</>}</button>
            )}
            {galleryVisible(run) && <button className="btn" style={inl} onClick={announce}><Icon name="trophy" /> {revealed ? 'המנצחים' : 'הכרזה על המנצחים'}</button>}
            {revealed && <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ votesRevealed: false })}><Icon name="undo" /> ביטול ההכרזה</button>}
            {!demo && <Link to="/admin" className="dim" style={{ fontSize: 14 }}>חזרה לניהול</Link>}
          </div>
        )}
        {isHost && galleryVisible(run) && (
          <div className="dim" style={{ fontSize: 13, textAlign: 'right' }}>
            {Object.keys(run.votes || {}).length} משתתפים הצביעו · {revealed ? 'התוצאות גלויות לכולם' : 'רק את רואה את מספר הקולות עד ההכרזה'}
          </div>
        )}
        {/* Live score table, host only: rises with every vote. */}
        {isHost && qs.scoring && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 14 }}>
            <span className="dim">ניקוד עכשיו:</span>
            {scoreRanking(run, { includeVotes: true }).map((r) => (
              <span key={r.group.id} style={{ fontWeight: 800, padding: '3px 12px', borderRadius: 999, background: r.group.color }}>{r.group.name} {r.total}</span>
            ))}
          </div>
        )}
        {isHost && !galleryVisible(run) && <div className="dim" style={{ fontSize: 14 }}>הגלריה עדיין לא נחשפה: כל קבוצה רואה כרגע רק את התמונות של עצמה. את רואה את כולן. ההצבעה תיפתח עם החשיפה.</div>}
        {scope === 'own' && (
          <div className="dim" style={{ fontSize: 14, textAlign: 'right' }}>
            אלה התמונות של {groups.find((g) => g.id === ownGroupId)?.name || 'הקבוצה שלכם'}. התמונות של כל הקבוצות ייחשפו בסוף הפעילות.
          </div>
        )}

        {scope === 'all' && groups.length > 1 && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', marginInline: -12, paddingInline: 12 }}>
            <button type="button" style={chip(groupFilter === 'all')} onClick={() => setGroupFilter('all')}>כל הקבוצות</button>
            {groups.map((g) => (
              <button key={g.id} type="button" style={chip(groupFilter === g.id, g.color)} onClick={() => setGroupFilter(g.id)}>{groups.indexOf(g) + 1}. {g.name}</button>
            ))}
          </div>
        )}

        {replaceError && <div style={{ color: '#FFB3C7', textAlign: 'center', fontWeight: 700 }}>{replaceError}</div>}
        {!sections.length ? (
          <div className="dim" style={{ textAlign: 'center', padding: 30 }}>עדיין אין תמונות.</div>
        ) : sections.map((s) => (
          <section key={s.key} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, textAlign: 'right' }}>
              <span style={{ fontWeight: 900, fontSize: 22, color: 'var(--accent)', flexShrink: 0 }}>{s.n}</span>
              <span style={{ fontWeight: 700, fontSize: 17, flex: 1 }}>{s.title}</span>
              <span className="dim" style={{ fontSize: 13, flexShrink: 0 }}>{s.photos.length} תמונות</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: effectiveGroup !== 'all' ? '1fr' : 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
              {s.photos.map((p) => (
                <PhotoCard key={photoKey(p)} p={p} vote={vote} wide={effectiveGroup !== 'all'} num={groupOrder(p.groupId) + 1} onOpen={() => setViewIndex(flat.indexOf(p))}
                  onReplace={canReplace(p) ? (file) => replacePhoto(p, file) : null} replacing={replacingKey === photoKey(p)} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {viewIndex !== null && <Viewer photos={flat} startIndex={viewIndex} vote={vote} onClose={() => setViewIndex(null)} />}
      {showWinners && <QuestWinners {...winnersProps(run)} onClose={() => setShowWinners(false)} />}
    </div>
  );
}
