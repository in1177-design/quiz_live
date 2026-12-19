import { useEffect, useRef, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { generateId } from '../utils/ids.js';
import { uploadQuestPhoto } from '../utils/questPhoto.js';
import { questSettings, currentTaskIndex, groupScore, galleryVisible, runTasks, taskDone, stageEntry, stageDone, stagePath, playerRiddleImage, normalizeTask, RIDDLE_PROMPT_DEFAULT, renameGroup, groupHostName, routeStep, taskPlacement, winnersProps } from '../utils/questRun.js';
import { Icon } from '../components/QuestIcons.jsx';
import AvatarPicker from '../components/AvatarPicker.jsx';
import AvatarBadge from '../components/AvatarBadge.jsx';
import { useJoinTitle, JoinHeading, JoinPinField, eventGuestFor, useFollowEvent } from '../components/JoinParts.jsx';
import QuestWinners from '../components/QuestWinners.jsx';
import { dbGet, dbSet, dbTransaction, dbWatch, serverTimestamp, watchServerOffset, runPath } from '../data/index.js';
import { ensureGuestId } from '../auth/index.js';

const IDENTITY_KEY = 'quest_identity';

function loadIdentity(pin) {
  try {
    const parsed = JSON.parse(localStorage.getItem(IDENTITY_KEY) || 'null');
    if (parsed && (!pin || parsed.pin === pin)) return parsed;
  } catch { /* ignore */ }
  return null;
}

function Shell({ children }) {
  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      <div className="card pop-in" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'center' }}>
        {children}
      </div>
    </div>
  );
}

function pickAutoGroup(run) {
  const groups = run.quest?.groups || [];
  const counts = Object.fromEntries(groups.map((g) => [g.id, 0]));
  Object.values(run.players || {}).forEach((p) => { if (p.groupId in counts) counts[p.groupId] += 1; });
  const min = Math.min(...Object.values(counts));
  const candidates = groups.filter((g) => counts[g.id] === min);
  return candidates[Math.floor(Math.random() * candidates.length)]?.id;
}

function JoinScreen({ initialPin, onJoined }) {
  // A game inside an event: the guest already gave a name and avatar in the event lobby, so this
  // goes straight to the group choice.
  const guest = eventGuestFor(initialPin);
  const [pin, setPin] = useState(initialPin || '');
  const [name, setName] = useState(guest?.name || '');
  const [avatar, setAvatar] = useState(guest?.avatar || { type: 'emoji', value: '🦊' });
  const [run, setRun] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useJoinTitle(runPath, 'quest/title', pin, 'quests');

  useEffect(() => { if (guest) findRun(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function findRun(e) {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      await ensureGuestId();
      const snap = await dbGet(runPath(pin.trim()));
      if (!snap.exists()) { setError(title ? 'הפעילות עוד לא התחילה, נסו שוב עוד רגע' : 'לא נמצאה פעילות עם הקוד הזה'); return; }
      setRun(snap.val());
    } catch (err) {
      console.error(err);
      setError('אין חיבור לפעילות כרגע');
    } finally {
      setBusy(false);
    }
  }

  async function join(groupId) {
    setBusy(true);
    try {
      // Re-read so auto-assignment balances on the latest team sizes.
      const fresh = (await dbGet(runPath(pin.trim()))).val() || run;
      const gid = groupId || pickAutoGroup(fresh);
      const playerId = generateId();
      await dbSet(`${runPath(pin.trim())}/players/${playerId}`, { name: name.trim().slice(0, 24), groupId: gid, avatar, joinedAt: Date.now() });
      const identity = { pin: pin.trim(), playerId, name: name.trim().slice(0, 24), groupId: gid, avatar };
      localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
      onJoined(identity);
    } catch (err) {
      console.error(err);
      setError('ההצטרפות נכשלה, נסו שוב');
    } finally {
      setBusy(false);
    }
  }

  if (!run) {
    return (
      <Shell>
        <JoinHeading label="הצטרפות לפעילות" title={title} />
        <AvatarBadge avatar={avatar} style={{ alignSelf: 'center' }} />
        <form onSubmit={findRun} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="input" placeholder="השם שלך" value={name} onChange={(e) => setName(e.target.value)} style={{ textAlign: 'center' }} />
          <AvatarPicker value={avatar} onChange={setAvatar} pin={pin.trim()} />
          {!(initialPin && title) && <JoinPinField pin={pin} setPin={setPin} fromLink={!!initialPin} title={title} />}
          {error && <div style={{ color: 'var(--opt-0)' }}>{error}</div>}
          <button className="btn" type="submit" disabled={busy || !pin.trim() || !name.trim()}>{busy ? 'רגע...' : 'המשך'}</button>
          {initialPin && title && <JoinPinField pin={pin} setPin={setPin} fromLink title={title} />}
        </form>
      </Shell>
    );
  }

  const s = questSettings(run.quest);
  const groups = run.quest?.groups || [];
  return (
    <Shell>
      {run.quest?.coverImageURL && <img src={run.quest?.coverImageURL} alt="" style={{ width: '100%', aspectRatio: '1280 / 850', objectFit: 'cover', borderRadius: 14, display: 'block' }} />}
      <div className="title" style={{ fontSize: 24 }}>{run.quest?.title}</div>
      <AvatarBadge avatar={avatar} size={64} style={{ alignSelf: 'center' }} />
      {s.groupAssignment === 'auto' ? (
        <>
          <div className="dim">המערכת תשבץ אותך לקבוצה</div>
          <button className="btn" disabled={busy} onClick={() => join(null)}>{busy ? 'רגע...' : 'הצטרפות'}</button>
        </>
      ) : (
        <>
          <div className="dim">בחרו את הקבוצה שלכם</div>
          {groups.map((g) => {
            const count = Object.values(run.players || {}).filter((p) => p.groupId === g.id).length;
            const hostName = groupHostName(g);
            return (
              <button key={g.id} className="btn" disabled={busy} onClick={() => join(g.id)} style={{ background: g.color, boxShadow: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                <span>{g.name}{hostName && <span style={{ fontWeight: 400, opacity: 0.8 }}> ({hostName})</span>}</span>
                {count > 0 && <span style={{ fontSize: 13, fontWeight: 500, opacity: 0.85 }}>{count === 1 ? 'משתתף אחד' : `${count} משתתפים`}</span>}
              </button>
            );
          })}
        </>
      )}
      {error && <div style={{ color: 'var(--opt-0)' }}>{error}</div>}
    </Shell>
  );
}

// The team's name as a pill; with canRename, a pencil opens a field to change it for the
// whole team (renameGroup).
function GroupName({ run, pin, group, canRename }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const pill = { fontWeight: 700, padding: '8px 16px', borderRadius: 999, background: group?.color, alignSelf: 'center' };
  if (!group) return null;
  if (!editing) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <div style={pill}>{group.name}</div>
        {canRename && (
          <button type="button" className="btn btn-secondary" title="שינוי שם הקבוצה" aria-label="שינוי שם הקבוצה"
            onClick={() => { setDraft(group.name); setEditing(true); }} style={{ padding: 8, display: 'flex' }}>
            <Icon name="edit" />
          </button>
        )}
      </div>
    );
  }
  async function save(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    try { await renameGroup(pin, run, group.id, draft); setEditing(false); } catch (err) { console.error(err); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="dim" style={{ fontSize: 14 }}>שם חדש לקבוצה (כולם יראו אותו)</div>
      <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} autoFocus style={{ textAlign: 'center', borderColor: group.color }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn" type="submit" disabled={busy || !draft.trim()} style={{ flex: 1 }}>{busy ? 'רגע...' : 'שמירה'}</button>
        <button className="btn btn-secondary" type="button" onClick={() => setEditing(false)} style={{ flex: 1 }}>ביטול</button>
      </div>
    </form>
  );
}

// Who has joined this team so far (live): avatar + name, the player first.
function TeamMembers({ run, groupId, meId, color }) {
  const members = Object.entries(run.players || {})
    .filter(([, p]) => p.groupId === groupId)
    .sort(([a, pa], [b, pb]) => (a === meId ? -1 : b === meId ? 1 : (pa.joinedAt || 0) - (pb.joinedAt || 0)));
  if (!members.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="dim" style={{ fontSize: 14 }}>{members.length === 1 ? 'רק את/ה בקבוצה בינתיים' : `בקבוצה שלך (${members.length}):`}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {members.map(([id, p]) => (
          <div key={id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 64 }}>
            <AvatarBadge avatar={p.avatar} size={48} borderColor={color} />
            <div style={{ fontSize: 13, fontWeight: id === meId ? 800 : 500, maxWidth: 64, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// One task, stage by stage in the order the host built it. A riddle moves on by itself after
// "הגענו!"; a photo or a question shows its result and a "המשך לשלב הבא" button. After the
// last stage: the task's fact and "המשך למשימה הבאה".
// sandbox (admin preview): no Firebase; sandbox.submit(stageId, part, data) stores results locally.
// embedded: fills its container (a phone frame) instead of the whole window.
export function TaskScreen({ run, identity, task, index, total, group, onSubmitted, onNext, sandbox = null, embedded = false }) {
  const pin = identity.pin;
  const entry = run.progress?.[identity.groupId]?.[task.id];
  const stages = task.stages;
  const entries = stages.map((st) => stageEntry(entry, st));
  // Stages this player already continued from (pressed "המשך" after its result).
  const [passed, setPassed] = useState([]);
  const lastIdx = stages.length - 1;
  let si = stages.findIndex((st, i) => !stageDone(st, entries[i]) || (i < lastIdx && st.type !== 'riddle' && !passed.includes(st.id)));
  if (si === -1) si = lastIdx;
  const stage = stages[si];
  const e = entries[si];
  const { answer, photo, arrived, firstTry } = e;
  const stageIsDone = stageDone(stage, e);
  const allDone = taskDone(task, entry);

  const [answerIndex, setAnswerIndex] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingURL, setPendingURL] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setAnswerIndex(null); setAnswerText(''); setPendingFile(null); setPendingURL(''); setCaption(''); setError('');
  }, [task.id, stage.id]);
  useEffect(() => () => { if (pendingURL) URL.revokeObjectURL(pendingURL); }, [pendingURL]);

  const base = `${runPath(pin)}/${stagePath(identity.groupId, task.id, stage.id)}`;

  // Stage timing: note (once per team, server time) when a timed stage was first on screen.
  const timing = !!stage.timed && run.status === 'running';
  const alreadyShown = !!e.shown;
  useEffect(() => {
    if (!timing || alreadyShown || answer || arrived || photo) return;
    if (sandbox) { sandbox.submit(stage.id, 'shown', { at: Date.now(), playerId: identity.playerId }); return; }
    dbTransaction(`${base}/shown`, (cur) => (cur ? undefined : { at: serverTimestamp(), playerId: identity.playerId }))
      .catch((err) => console.error(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timing, alreadyShown, base, !!(answer || arrived || photo)]);

  // part: 'answer' | 'arrived' | 'photo'. The first submission of each part per team wins, so
  // teammates sending at the same moment don't overwrite each other.
  async function submit(part, payload) {
    if (sandbox) {
      sandbox.submit(stage.id, part, { ...payload, playerId: identity.playerId, playerName: identity.name, at: Date.now() });
      return true;
    }
    const result = await dbTransaction(`${base}/${part}`, (cur) => {
      if (cur) return undefined;
      return { ...payload, playerId: identity.playerId, playerName: identity.name, at: Date.now() };
    });
    onSubmitted?.(task.id);
    return result.committed;
  }

  async function run_(fn, failText) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      console.error(err);
      setError(failText);
    } finally {
      setBusy(false);
    }
  }

  const submitAnswer = () => run_(async () => {
    if (stage.questionKind === 'open') {
      await submit('answer', { answerText: answerText.trim(), correct: null, points: 10, serverAt: serverTimestamp() });
    } else {
      const correct = answerIndex === stage.correctIndex;
      // Second chance: a first wrong answer is kept aside and the team answers once more.
      if (!correct && questSettings(run.quest).secondChance && !firstTry) {
        await submit('firstTry', { answerIndex });
        setAnswerIndex(null);
        return;
      }
      await submit('answer', { answerIndex, correct, points: correct ? 10 : 0, serverAt: serverTimestamp() });
    }
  }, 'השליחה נכשלה, נסו שוב');

  const markArrived = () => run_(() => submit('arrived', { serverAt: sandbox ? Date.now() : serverTimestamp() }), 'לא הצלחנו לשמור, נסו שוב');

  function pickPhoto(ev) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setPendingFile(file);
    setPendingURL(URL.createObjectURL(file));
  }

  const sendPhoto = () => run_(async () => {
    if (!pendingFile || !caption.trim()) return;
    if (sandbox) {
      const url = URL.createObjectURL(pendingFile);
      await submit('photo', { photoURL: url, previewURL: url, caption: caption.trim(), points: 10, serverAt: Date.now() });
      return;
    }
    const { photoURL, previewURL } = await uploadQuestPhoto({ pin, groupId: identity.groupId, taskId: task.id, stageId: stage.id, file: pendingFile });
    await submit('photo', { photoURL, previewURL, caption: caption.trim(), points: 10, serverAt: serverTimestamp() });
  }, 'העלאת התמונה נכשלה, נסו שוב');

  const s = questSettings(run.quest);
  const nextLabel = index + 1 < total ? 'המשך למשימה הבאה' : 'סיום';
  const showNextStage = stageIsDone && si < lastIdx;
  const showTaskEnd = allDone && si === lastIdx;
  const timerOn = !!stage.timed && !(answer || arrived || photo) && run.status === 'running';
  // A bonus task (after the team's route) may be skipped when each team goes at its own pace.
  const isBonus = taskPlacement(task) === 'bonus';
  const canSkip = isBonus && !allDone && s.pacing !== 'host';
  const skipBonus = () => run_(async () => {
    if (sandbox) { onNext?.(); return; }
    await dbSet(`${runPath(pin)}/progress/${identity.groupId}/${task.id}/skipped`, true);
  }, 'לא הצלחנו לדלג, נסו שוב');

  return (
    <div style={{ minHeight: embedded ? '100%' : '100dvh', background: T.bg, color: T.text, display: 'flex', justifyContent: 'center', fontFamily: 'Assistant, system-ui, sans-serif' }}>
      <div style={{ width: '100%', maxWidth: 480, minHeight: embedded ? '100%' : '100dvh', boxSizing: 'border-box', padding: '24px 20px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header: team, task count (and points). */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontWeight: 800, fontSize: 15, padding: '6px 14px', borderRadius: 999, background: group?.color || T.yellow, color: T.bg }}>{group?.name}</span>
          <span style={{ fontWeight: 600, fontSize: 15, color: T.dim }}>
            {isBonus ? 'משימת בונוס' : <>משימה {index + 1} מתוך {total}</>}
            {s.scoring && s.showScore && <> · <span style={{ color: T.text, fontWeight: 800 }}>{groupScore(run, identity.groupId, { includeVotes: !!run.votesRevealed })}</span> נק׳</>}
          </span>
        </div>

        {/* Stage bar: type + "שלב N מתוך M" + one segment per stage. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14, fontWeight: 700, color: T.dim }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><StageIcon type={stage.type} /><span>{STAGE_WORD[stage.type]}</span></span>
            <span>שלב {si + 1} מתוך {stages.length}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`, gap: 4 }}>
            {stages.map((st, i) => (
              <span key={st.id} style={{ height: 6, borderRadius: 3, background: i < si || (i === si && stageIsDone) ? T.yellow : i === si ? T.text : T.track }} />
            ))}
          </div>
        </div>

        <div key={stage.id} className="pop-in" style={{ display: 'flex', flexDirection: 'column', gap: 16, flexGrow: 1 }}>
          {stage.type === 'riddle' && (
            <>
              <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.45, whiteSpace: 'pre-line', color: arrived ? T.dim : T.text }}>{stage.text}</div>
              <StageImage url={playerRiddleImage(stage)} />
              {/* After "הגענו!" no confirmation panel: it's only the team's own tap, nothing checks it. */}
            </>
          )}

          {stage.type === 'photo' && (
            <>
              <StageImage url={stage.imageURL} />
              <h1 style={H1}>{stage.text}</h1>
              {stage.description && <div style={{ fontSize: 20, lineHeight: 1.6, whiteSpace: 'pre-line', color: T.dim }}>{stage.description}</div>}
              {!photo && !pendingFile && (
                <label style={{ minHeight: 150, border: `2px dashed ${T.yellow}`, borderRadius: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, cursor: busy ? 'default' : 'pointer', textAlign: 'center' }}>
                  <ImageIcon size={36} color={T.yellow} />
                  <span style={{ fontSize: 20, fontWeight: 800 }}>בחרו תמונה מהגלריה</span>
                  <span style={{ fontSize: 14, color: T.dim }}>תמונה אחת לכל משימה</span>
                  <input type="file" accept="image/*" onChange={pickPhoto} disabled={busy} style={{ display: 'none' }} />
                </label>
              )}
              {!photo && pendingFile && (
                <>
                  <div style={{ position: 'relative' }}>
                    <img src={pendingURL} alt="" style={{ width: '100%', height: 260, objectFit: 'cover', borderRadius: 16, display: 'block' }} />
                    <label style={{ position: 'absolute', bottom: 12, left: 12, minHeight: 40, display: 'flex', alignItems: 'center', gap: 6, padding: '0 14px', borderRadius: 999, background: 'rgba(11,15,43,0.82)', color: T.text, fontSize: 14, fontWeight: 700, cursor: busy ? 'default' : 'pointer' }}>
                      <ImageIcon size={16} color={T.text} />תמונה אחרת
                      <input type="file" accept="image/*" onChange={pickPhoto} disabled={busy} style={{ display: 'none' }} />
                    </label>
                  </div>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: T.dim }}>כותרת לתמונה</span>
                    <input value={caption} onChange={(ev) => setCaption(ev.target.value)} maxLength={120} placeholder="מה רואים בתמונה?"
                      style={{ background: T.bg, border: `2px solid ${T.yellow}`, borderRadius: 14, minHeight: 52, fontSize: 17, color: T.text, padding: '0 14px', textAlign: 'right', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', width: '100%' }} />
                  </label>
                </>
              )}
              {photo && (
                <>
                  <SentLine text={photo.playerName ? `התמונה נשלחה על ידי ${photo.playerName}` : 'התמונה נשלחה'} />
                  {(photo.previewURL || photo.photoURL) && <img src={photo.previewURL || photo.photoURL} alt="" style={{ width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 16, display: 'block' }} />}
                  {photo.caption && <div style={{ fontSize: 20, fontWeight: 800, textAlign: 'center' }}>״{photo.caption}״</div>}
                </>
              )}
            </>
          )}

          {stage.type === 'question' && (
            <>
              <StageImage url={stage.imageURL} />
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <h1 style={{ ...H1, flexGrow: 1, color: answer ? T.dim : T.text }}>{stage.text}</h1>
                {timerOn && <TimerRing shownAt={e.shown?.at} />}
              </div>
              {!answer && firstTry && (
                <div style={{ background: 'rgba(255,179,199,0.12)', borderRadius: 14, padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <XCircle />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 17, fontWeight: 800, color: '#FFB3C7' }}>לא נכון. הזדמנות שנייה ואחרונה</span>
                    {s.scoring && s.points.retryPenalty > 0 && <span style={{ fontSize: 15 }}>תשובה נכונה עכשיו שווה {s.points.retryPenalty} נקודות פחות</span>}
                  </div>
                </div>
              )}
              {!answer && (stage.questionKind === 'open' ? (
                <textarea rows={3} placeholder="התשובה שלכם" value={answerText} onChange={(ev) => setAnswerText(ev.target.value)}
                  style={{ background: T.bg, border: `2px solid ${T.yellow}`, borderRadius: 14, fontSize: 17, color: T.text, padding: 14, textAlign: 'right', fontFamily: 'inherit', resize: 'vertical', outline: 'none' }} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(stage.options || []).map((opt, i) => (opt ? (
                    <button key={i} type="button" aria-pressed={answerIndex === i} disabled={firstTry?.answerIndex === i} onClick={() => setAnswerIndex(i)}
                      style={{
                        border: 'none', borderRadius: 16, minHeight: 60, padding: '8px 16px', background: OPT_COLORS[i % 4], color: T.bg,
                        fontFamily: 'inherit', fontWeight: 800, fontSize: 19, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right',
                        outline: answerIndex === i ? `3px solid ${T.yellow}` : 'none', outlineOffset: 2,
                        opacity: firstTry?.answerIndex === i ? 0.2 : (answerIndex === null || answerIndex === i ? 1 : 0.45), transition: 'opacity .15s',
                        textDecoration: firstTry?.answerIndex === i ? 'line-through' : 'none', cursor: firstTry?.answerIndex === i ? 'default' : 'pointer',
                      }}>
                      <OptShape i={i} />
                      <span style={{ flexGrow: 1 }}>{opt}</span>
                    </button>
                  ) : null))}
                </div>
              ))}
              {answer && (
                <>
                  {stage.questionKind === 'open' ? (
                    <DonePanel title="התשובה נשלחה" sub={answer.answerText ? `״${answer.answerText}״` : ''} />
                  ) : answer.correct ? (
                    <DonePanel title="תשובה נכונה!" sub={`התשובה: ${stage.options?.[stage.correctIndex] || ''}`} />
                  ) : (
                    <div style={{ background: 'rgba(255,179,199,0.12)', borderRadius: 14, padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
                      <XCircle />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ fontSize: 17, fontWeight: 800, color: '#FFB3C7' }}>לא הפעם</span>
                        <span style={{ fontSize: 15 }}>התשובה הנכונה: <b>{stage.options?.[stage.correctIndex] || ''}</b></span>
                      </div>
                    </div>
                  )}
                  {answer.playerName && <div style={{ fontSize: 14, color: T.dim }}>נשלח ע״י {answer.playerName}</div>}
                  <StageImage url={stage.answerImageURL} />
                  {stage.explanation && <div style={{ fontSize: 20, lineHeight: 1.6, whiteSpace: 'pre-line' }}>{stage.explanation}</div>}
                </>
              )}
            </>
          )}

          {showTaskEnd && task.hint && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', borderTop: `1px solid ${T.track}`, paddingTop: 14 }}>
              <BulbIcon />
              <div style={{ fontSize: 20, lineHeight: 1.6, whiteSpace: 'pre-line' }}>{task.hint}</div>
            </div>
          )}
        </div>

        {/* Bottom actions. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 'auto' }}>
          {error && <div style={{ color: '#FFB3C7', textAlign: 'center', fontSize: 15, fontWeight: 700 }}>{error}</div>}
          {stage.type === 'riddle' && !arrived && (
            <>
              {(stage.prompt ?? RIDDLE_PROMPT_DEFAULT).trim() && <div style={{ fontSize: 19, lineHeight: 1.6, color: T.dim, textAlign: 'center', whiteSpace: 'pre-line' }}>{(stage.prompt ?? RIDDLE_PROMPT_DEFAULT).trim()}</div>}
              <BigButton onClick={markArrived} disabled={busy} style={{ minHeight: 64, fontSize: 20 }}><PinIcon />הגענו!</BigButton>
            </>
          )}
          {stage.type === 'photo' && !photo && pendingFile && (
            <BigButton onClick={sendPhoto} disabled={busy || !caption.trim()}>{busy ? 'מעלה...' : 'שליחת התמונה'}</BigButton>
          )}
          {stage.type === 'question' && !answer && (
            <BigButton onClick={submitAnswer} disabled={busy || (stage.questionKind === 'open' ? !answerText.trim() : answerIndex === null)}>
              {busy ? 'שולח...' : 'שליחת התשובה'}
            </BigButton>
          )}
          {showNextStage && <BigButton onClick={() => setPassed((p) => [...p, stage.id])}>המשך לשלב הבא</BigButton>}
          {showTaskEnd && (s.pacing === 'host'
            ? <div style={{ fontSize: 15, color: T.dim, textAlign: 'center', minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>ממתינים שהמנחה יעביר למשימה הבאה...</div>
            : <BigButton onClick={onNext}>{nextLabel}</BigButton>)}
          {canSkip && (
            <button type="button" onClick={skipBonus} disabled={busy} style={{ background: 'none', border: 'none', minHeight: 44, fontWeight: 700, fontSize: 15, color: T.dim, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline' }}>
              דילוג על הבונוס
            </button>
          )}
          <Link to={sandbox ? '#' : `/gallery?pin=${pin}`} onClick={sandbox ? (ev) => ev.preventDefault() : undefined} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, fontWeight: 700, fontSize: 15, color: T.dim, textDecoration: 'none' }}>
            <ImageIcon size={18} color="currentColor" />
            <span>{galleryVisible(run) ? 'לגלריה של כל הקבוצות' : 'התמונות של הקבוצה שלנו'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

// ---- Task screen look (flat navy, yellow accent) ---------------------------------------------
const T = { bg: '#0B0F2B', text: '#f3f0ff', dim: '#B4B9DC', track: '#232A5C', yellow: '#FFD84D', green: '#4fd8a5' };
const OPT_COLORS = ['#C9B6FF', '#9CC9FF', '#9EEBCB', '#FFB3C7'];
const STAGE_WORD = { riddle: 'חידה', photo: 'צילום', question: 'שאלה' };
const H1 = { margin: 0, fontSize: 26, fontWeight: 800, lineHeight: 1.2, whiteSpace: 'pre-line' };

function BigButton({ children, style, ...props }) {
  return (
    <button type="button" {...props}
      style={{ border: 'none', borderRadius: 16, minHeight: 56, width: '100%', fontFamily: 'inherit', fontWeight: 800, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: props.disabled ? 'default' : 'pointer', background: T.yellow, color: T.bg, opacity: props.disabled ? 0.45 : 1, ...style }}>
      {children}
    </button>
  );
}

function StageImage({ url }) {
  return url ? <img src={url} alt="" style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 16, display: 'block' }} /> : null;
}

function CheckCircle() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="11" fill={T.green} />
      <path d="M7 12.5 L10.5 16 L17 9" fill="none" stroke={T.bg} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XCircle() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="11" fill="#FFB3C7" />
      <path d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5" stroke={T.bg} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function DonePanel({ title, sub }) {
  return (
    <div style={{ background: 'rgba(79,216,165,0.12)', borderRadius: 14, padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
      <CheckCircle />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 17, fontWeight: 800, color: T.green }}>{title}</span>
        {sub && <span style={{ fontSize: 14 }}>{sub}</span>}
      </div>
    </div>
  );
}

function SentLine({ text }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: T.green, fontWeight: 800, fontSize: 16 }}>
      <CheckCircle />{text}
    </div>
  );
}

function StageIcon({ type }) {
  const p = { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true, fill: 'none', stroke: T.yellow, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (type === 'riddle') return <svg {...p}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
  if (type === 'photo') return <svg {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="10" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7" /><circle cx="12" cy="17" r="0.6" fill={T.yellow} /></svg>;
}

function ImageIcon({ size = 18, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="9" cy="10" r="1.8" fill={color} />
      <path d="M4 18 L10 13 L14 16 L17 13 L21 17" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 22s-7-6.4-7-12a7 7 0 0 1 14 0c0 5.6-7 12-7 12Z" fill={T.bg} />
      <circle cx="12" cy="10" r="2.6" fill={T.yellow} />
    </svg>
  );
}

function BulbIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} fill="none" stroke={T.yellow} strokeWidth="2" strokeLinecap="round">
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />
    </svg>
  );
}

function OptShape({ i }) {
  const p = { width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': true, style: { flexShrink: 0 } };
  const k = i % 4;
  if (k === 0) return <svg {...p}><path d="M12 3 L22 20 L2 20 Z" fill={T.bg} /></svg>;
  if (k === 1) return <svg {...p}><path d="M12 2 L22 12 L12 22 L2 12 Z" fill={T.bg} /></svg>;
  if (k === 2) return <svg {...p}><circle cx="12" cy="12" r="10" fill={T.bg} /></svg>;
  return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" fill={T.bg} /></svg>;
}

// Timed questions have no time limit (the team's answer time is what counts), so the ring shows
// the seconds since the question was first on screen and fills up once a minute.
function TimerRing({ shownAt }) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => watchServerOffset(setOffset), []);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const secs = typeof shownAt === 'number' ? Math.max(0, Math.floor((now + offset - shownAt) / 1000)) : 0;
  const r = 24;
  const c = 2 * Math.PI * r;
  const frac = (secs % 60) / 60;
  return (
    <div style={{ position: 'relative', width: 60, height: 60, flexShrink: 0 }} aria-label={`${secs} שניות`} role="img">
      <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="30" cy="30" r={r} fill="none" stroke={T.track} strokeWidth="6" />
        <circle cx="30" cy="30" r={r} fill="none" stroke={T.yellow} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: 'stroke-dashoffset .25s linear' }} />
      </svg>
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 18 }}>{secs}</span>
    </div>
  );
}

// /#/quest?demo=1 — the participant screens on a sample quest, no live activity needed. Plays
// like the real thing (הגענו, picking a photo, answering) but keeps everything in this page.
const DEMO_GROUP = { id: 'g1', name: 'המהירים', color: '#ff6b6b' };
const DEMO_TASKS = [
  { id: 'd1', hint: 'עובדה קטנה: את העובדה הזו המשתתפים רואים בסוף המשימה.', stages: [
    { id: 'r', type: 'riddle', text: 'יש לי מפתחות אבל אין לי מנעול,\nיש לי מקום אבל אין לי חדר.\nחפשו אותי ליד הכניסה!' },
    { id: 'p', type: 'photo', text: 'צלמו את כל הקבוצה ליד מה שמצאתם', description: 'כולם צריכים להיות בתמונה!' },
    { id: 'q', type: 'question', text: 'מה מצאתם ליד הכניסה?', options: ['מקלדת', 'פסנתר', 'מפה', 'ארגז'], correctIndex: 0, explanation: 'למקלדת יש מקשים (מפתחות) ורווח (מקום).', timed: true },
  ] },
  { id: 'd2', hint: '', stages: [
    { id: 'q', type: 'question', text: 'כמה רגליים יש לעכביש?', options: ['6', '8', '10', '12'], correctIndex: 1, explanation: '' },
  ] },
].map((t) => normalizeTask({ ...t, kind: 'stages' }));

function QuestDemo() {
  const [i, setI] = useState(0);
  const [progress, setProgress] = useState({});
  const identity = { pin: 'demo', playerId: 'demo', name: 'נועה', groupId: DEMO_GROUP.id };
  const run = {
    quest: { title: 'הדמיה', settings: { ...questSettings({}), pacing: 'self', scoring: true }, groups: [DEMO_GROUP], tasks: DEMO_TASKS },
    status: 'running', hostIndex: i, players: { demo: { name: identity.name, groupId: DEMO_GROUP.id } },
    progress: { [DEMO_GROUP.id]: progress },
  };
  const sandbox = {
    submit: (stageId, part, data) => setProgress((p) => {
      const taskId = DEMO_TASKS[i].id;
      if (p[taskId]?.s?.[stageId]?.[part]) return p;
      const t = p[taskId] || {};
      return { ...p, [taskId]: { ...t, s: { ...(t.s || {}), [stageId]: { ...(t.s?.[stageId] || {}), [part]: data } } } };
    }),
  };
  if (i >= DEMO_TASKS.length) {
    return (
      <Shell>
        <div className="title" style={{ fontSize: 26 }}>סוף ההדמיה</div>
        <button className="btn" onClick={() => { setProgress({}); setI(0); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name="refresh" /> מההתחלה</button>
      </Shell>
    );
  }
  return (
    <TaskScreen key={DEMO_TASKS[i].id} run={run} identity={identity} task={DEMO_TASKS[i]} index={i} total={DEMO_TASKS.length}
      group={DEMO_GROUP} sandbox={sandbox} onNext={() => setI(i + 1)} />
  );
}

export default function QuestPlay() {
  const [searchParams] = useSearchParams();
  if (searchParams.get('demo')) return <QuestDemo />;
  return <QuestPlayLive />;
}

function QuestPlayLive() {
  const [searchParams] = useSearchParams();
  const initialPin = searchParams.get('pin') || '';
  const [identity, setIdentity] = useState(() => loadIdentity(initialPin));
  useFollowEvent(identity?.pin || initialPin);
  const [run, setRun] = useState(undefined);
  // Self-paced: after a submit, keep showing that task (with its ✓ and fact) until the player taps next.
  const [heldTaskId, setHeldTaskId] = useState(null);
  // The winners announcement opens by itself on every player's phone when the host announces.
  const [showWinners, setShowWinners] = useState(false);
  const announced = !!run?.votesRevealed;
  useEffect(() => { setShowWinners(announced); }, [announced]);
  // When the host reveals the gallery, every phone switches to the gallery view (once, as it happens;
  // not on a page load that finds it already revealed). An announcement opens the winners instead.
  const navigate = useNavigate();
  const revealedNow = !!run?.galleryRevealed;
  const openedAt = run?.galleryOpenedAt || 0;
  const seenReveal = useRef(null);
  const seenOpened = useRef(null);
  useEffect(() => {
    if (!run) return;
    // Runs on any screen (task, waiting, end): the host pressing "open gallery", or the reveal turning on.
    const pressed = seenOpened.current !== null && openedAt > seenOpened.current;
    const revealed = seenReveal.current === false && revealedNow;
    if ((pressed || revealed) && !announced && identity) navigate(`/gallery?pin=${identity.pin}`);
    seenReveal.current = revealedNow;
    seenOpened.current = openedAt;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedNow, openedAt, !!run]);

  useEffect(() => {
    if (!identity) return undefined;
    return dbWatch(runPath(identity.pin), (snap) => setRun(snap.val()), (err) => { console.error(err); setRun(null); });
  }, [identity]);

  function leave() {
    localStorage.removeItem(IDENTITY_KEY);
    setIdentity(null);
    setRun(undefined);
  }

  if (!identity) return <JoinScreen initialPin={initialPin} onJoined={setIdentity} />;
  if (run === undefined) return <Shell><div className="dim">טוען...</div></Shell>;
  if (!run || !run.players?.[identity.playerId]) {
    return (
      <Shell>
        <div>הפעילות הזו כבר לא פעילה.</div>
        <button className="btn" onClick={leave}>הצטרפות מחדש</button>
      </Shell>
    );
  }

  const groups = run.quest?.groups || [];
  const group = groups.find((g) => g.id === identity.groupId);
  const myAvatar = run.players[identity.playerId]?.avatar || identity.avatar;
  const tasks = runTasks(run);
  const s = questSettings(run.quest);
  // Before the reveal (in 'end' mode) the gallery shows only this team's photos.
  const galleryLink = <Link to={`/gallery?pin=${identity.pin}`} className="btn btn-secondary" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name="image" /> {galleryVisible(run) ? 'לגלריה' : 'התמונות שלנו'}</Link>;

  if (run.status === 'lobby') {
    return (
      <Shell>
        {run.quest?.coverImageURL && <img src={run.quest?.coverImageURL} alt="" style={{ width: '100%', aspectRatio: '1280 / 850', objectFit: 'cover', borderRadius: 14, display: 'block' }} />}
        <div className="title" style={{ fontSize: 24 }}>{run.quest?.title}</div>
        {myAvatar && <AvatarBadge avatar={myAvatar} borderColor={group?.color} style={{ alignSelf: 'center' }} />}
        <GroupName run={run} pin={identity.pin} group={group} canRename={s.groupRename} />
        <div className="dim">שלום {identity.name}! ממתינים שהמנחה יתחיל...</div>
        <TeamMembers run={run} groupId={identity.groupId} meId={identity.playerId} color={group?.color} />
      </Shell>
    );
  }

  const heldIdx = s.pacing !== 'host' && heldTaskId ? tasks.findIndex((t) => t.id === heldTaskId) : -1;
  const idx = heldIdx !== -1 ? heldIdx : currentTaskIndex(run, identity.groupId);
  // The number shown is the step in this group's route, not the task's place in the editor.
  const step = idx < tasks.length ? Math.max(0, routeStep(run, identity.groupId, idx)) : idx;
  const winners = showWinners && announced ? <QuestWinners {...winnersProps(run)} galleryHref={`/gallery?pin=${identity.pin}`} onClose={() => setShowWinners(false)} /> : null;
  // The host stopped the current task: whoever hasn't just submitted waits for the next one.
  if (run.stopped && run.status === 'running' && idx < tasks.length && heldIdx === -1) {
    return (
      <Shell>
        <Icon name="stop" size={56} />
        <div className="title" style={{ fontSize: 26 }}>המשימה הסתיימה</div>
        <div className="dim">המנחה סגר את המשימה. מחכים למשימה הבאה...</div>
        {galleryLink}
      </Shell>
    );
  }
  if (run.status === 'ended' || idx >= tasks.length) {
    return (
      <Shell>
        <div className="title" style={{ fontSize: 26 }}>{run.status === 'ended' ? 'הפעילות הסתיימה' : 'סיימתם את כל המשימות!'}</div>
        {myAvatar && <AvatarBadge avatar={myAvatar} borderColor={group?.color} style={{ alignSelf: 'center' }} />}
        <div style={{ fontWeight: 700, padding: '8px 16px', borderRadius: 999, background: group?.color, alignSelf: 'center' }}>{group?.name}</div>
        {s.scoring && s.showScore && <div style={{ fontSize: 20, fontWeight: 800 }}>{groupScore(run, identity.groupId, { includeVotes: !!run.votesRevealed })} נקודות</div>}
        {announced && <button type="button" className="btn" onClick={() => setShowWinners(true)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name="trophy" /> המנצחים</button>}
        {galleryLink}
        {winners}
      </Shell>
    );
  }

  return (
    <>
      <TaskScreen
        key={tasks[idx].id}
        run={run} identity={identity} task={tasks[idx]} index={step} total={tasks.length} group={group}
        onSubmitted={(taskId) => setHeldTaskId(taskId)}
        onNext={() => setHeldTaskId(null)}
      />
      {winners}
    </>
  );
}
