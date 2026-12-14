import { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import AccountGate from '../components/AccountGate.jsx';
import AppFrame from '../components/AppFrame.jsx';
import QuestWinners from '../components/QuestWinners.jsx';
import ShareGalleryPanel from '../components/ShareGalleryPanel.jsx';
import JoinLinkPanel from '../components/JoinLinkPanel.jsx';
import AvatarBadge from '../components/AvatarBadge.jsx';
import { Icon, StageChain } from '../components/QuestIcons.jsx';
import { Leaderboard } from '../ui';
import { questSettings, currentTaskIndex, groupScore, galleryVisible, questJoinUrl, runPhotos, deleteRunPhotos, runTasks, taskDone, completedCount, taskHasQuestion, taskTimed, taskAdminTitle, stageEntry, STAGE_TYPES, questionMs, stageMs, formatSeconds, questionRanking, votingOpen, stagePath, winnersProps, ANNOUNCE_FIELDS, groupHostName, runRoutesFor, groupRoute, TASK_ORDER_MODES } from '../utils/questRun.js';
import MyEvents from './MyEvents.jsx';
import EventForm from './EventForm.jsx';
import EventPage from './EventPage.jsx';
import EventGallery from './EventGallery.jsx';
import { dbUpdate, dbWatch, runPath } from '../data/index.js';
import { eventJoinUrl } from '../utils/ids.js';

// One cell of the team × task table: one mark per stage, in order — 📍 arrived, the photo
// thumbnail, ✅/❌ (+ time). A stage not reached yet shows faint.
function stageMark(stage, e, key) {
  const faint = (name, title) => <span key={key} title={title} style={{ opacity: 0.35, display: 'inline-flex' }}><Icon name={name} size={20} /></span>;
  // A timed stage shows how long the team took on it.
  const withTime = (node) => {
    const t = stage.timed ? stageMs(e) : null;
    if (t == null) return node;
    return <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{node}<span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{formatSeconds(t)}</span></span>;
  };
  if (stage.type === 'riddle') return e.arrived ? withTime(<span key={key} title="לחצו הגענו" style={{ display: 'inline-flex' }}><Icon name="riddle" size={22} color={GREEN} /></span>) : faint('riddle', 'עוד לא לחצו הגענו');
  if (stage.type === 'photo') {
    if (!e.photo) return faint('photo', 'עוד לא העלו תמונה');
    if (e.photo.photoDeleted) return faint('trash', 'התמונה נמחקה');
    return withTime(<img key={key} src={e.photo.previewURL || e.photo.photoURL} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8, display: 'block' }} />);
  }
  if (!e.answer) return faint('question', 'עוד לא ענו');
  const ms = stage.timed ? questionMs(e) : null;
  return (
    <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <span style={{ display: 'inline-flex' }} title={e.answer.answerText || (e.answer.correct ? 'נכון' : 'לא נכון')}>
        {stage.questionKind === 'open' ? <Icon name="note" size={22} /> : <Icon name={e.answer.correct ? 'checkCircle' : 'xCircle'} size={22} color={e.answer.correct ? GREEN : RED} />}
      </span>
      {ms != null && <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{formatSeconds(ms)}</span>}
    </span>
  );
}
function cellContent(p, task) {
  const entries = task.stages.map((s) => stageEntry(p, s));
  if (!entries.some((e) => e.arrived || e.photo || e.answer)) return <span className="dim">·</span>;
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, flexWrap: 'wrap', opacity: taskDone(task, p) ? 1 : 0.75 }}>
      {task.stages.map((s, i) => stageMark(s, entries[i], s.id))}
    </div>
  );
}

const GREEN = '#4fd8a5';
const RED = '#FF8FA8';
const inl = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 };

// A task's stage icons in order (+ a timer when a question is timed).
function TaskIcons({ task }) {
  return (
    <span style={{ ...inl, gap: 4 }}>
      <StageChain stages={task.stages} size={15} />
      {taskTimed(task) && <Icon name="timer" size={15} />}
    </span>
  );
}

function QuestHostInner() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const pin = searchParams.get('pin') || '';
  const [run, setRun] = useState(undefined);
  const [openAnswer, setOpenAnswer] = useState(null);
  const [openGroup, setOpenGroup] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [showWinners, setShowWinners] = useState(false);

  useEffect(() => {
    if (!pin) return undefined;
    return dbWatch(runPath(pin), (snap) => setRun(snap.val()), (err) => { console.error(err); setRun(null); });
  }, [pin]);

  if (!pin) return <div className="screen"><div className="card">חסר קוד פעילות בכתובת. פתחו פעילות מ<Link to="/admin">המשחקים שלי</Link>.</div></div>;
  if (run === undefined) return <div className="screen"><div className="dim">טוען...</div></div>;
  if (!run) return <div className="screen"><div className="card">לא נמצאה פעילות עם הקוד {pin}.</div></div>;

  const s = questSettings(run.quest);
  const groups = run.quest?.groups || [];
  const tasks = runTasks(run);
  const players = Object.values(run.players || {});
  const setRunFields = (fields) => dbUpdate(runPath(pin), fields);

  const photoCount = runPhotos(run).length;
  const hasQuestions = tasks.some(taskHasQuestion);
  const hostIdx = run.hostIndex || 0;
  // hostIndex is a step: with rotation / balanced random each group does another task in it.
  const sameOrder = s.taskOrder === 'same' || !run.routes;
  const hostTask = sameOrder ? tasks[hostIdx] : null;
  const groupsDoneOnHostTask = groups.filter((g) => {
    const t = tasks[groupRoute(run, g.id)[hostIdx]];
    return t && taskDone(t, run.progress?.[g.id]?.[t.id]);
  }).length;
  // The routes are drawn once, when the run starts, and stay fixed (also after "החזרה לפעילות").
  const startRun = () => setRunFields(run.routes ? { status: 'running' } : { status: 'running', routes: runRoutesFor(run) });

  function endRun() {
    if (!confirm('לסיים את הפעילות? המשתתפים יראו מסך סיום.')) return;
    setRunFields({ status: 'ended', galleryRevealed: true });
  }

  return (
    <div className="screen qh-screen" style={{ minHeight: 0, padding: 0 }}>
      <div style={{ width: '100%', maxWidth: 1200, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Back to the admin list (the run keeps going; the host can come back via "הפעל פעילות"). RTL: back points right. */}
        <Link to="/admin" className="btn btn-secondary" style={{ ...inl, alignSelf: 'flex-start', textDecoration: 'none' }}>
          <Icon name="chevronRight" /> חזרה לניהול
        </Link>
        <div className="card qh-head" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          {run.quest?.coverImageURL && <img src={run.quest.coverImageURL} alt="" style={{ width: 200, height: 136, objectFit: 'cover', borderRadius: 12 }} />}
          <div style={{ flex: 1, minWidth: 240, textAlign: 'right' }}>
            <div className="title" style={{ fontSize: 28 }}>{run.quest?.title}</div>
            <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>קוד הצטרפות: <span style={{ letterSpacing: 3 }}>{run.eventCode || pin}</span></div>
            <div className="dim" style={{ fontSize: 13, marginTop: 6 }}>
              {players.length} משתתפים · {s.pacing === 'host' ? 'המנחה מקדם' : 'כל קבוצה בקצב שלה'} · סדר {Object.fromEntries(TASK_ORDER_MODES)[s.taskOrder]} · {s.scoring ? 'עם ניקוד' : 'בלי ניקוד'} · גלריה {s.galleryReveal === 'live' ? 'בזמן אמת לכולם' : (run.galleryRevealed ? 'נחשפה לכולם' : 'כל קבוצה רואה רק את שלה')}
            </div>
            <JoinLinkPanel url={run.eventCode ? eventJoinUrl(run.eventCode) : questJoinUrl(pin)} qrSize={110} style={{ marginTop: 12 }} />
          </div>
          <div className="qh-actions" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Buttons in the order a host uses them during the event. */}
            {run.status === 'lobby' && <button className="btn" style={inl} onClick={startRun}><Icon name="play" /> התחלת הפעילות</button>}
            {run.status === 'running' && (
              <button className="btn btn-secondary" style={inl} disabled={!!run.stopped}
                onClick={() => { if (window.confirm('לעצור את המשימה הנוכחית לכל הקבוצות?')) setRunFields({ stopped: true }); }}>
                <Icon name="stop" /> {run.stopped ? 'המשימה הופסקה' : 'הפסק את המשימה'}
              </button>
            )}
            {hasQuestions && <button className="btn btn-secondary" style={inl} onClick={() => setShowResults(true)}><Icon name="trophy" /> תוצאות השאלות</button>}
            {/* Opens the gallery on every player's phone and starts voting; the host goes there too. */}
            <button className="btn btn-secondary" style={inl}
              onClick={() => { setRunFields({ galleryRevealed: true, votingOpen: true, galleryOpenedAt: Date.now() }); navigate(`/gallery?pin=${pin}`); }}>
              <Icon name="image" /> פתיחת הגלריה
            </button>
            {/* Photo contest: voting opens with the gallery reveal; the announcement shows the counts to everyone. */}
            {galleryVisible(run) && photoCount > 0 && !run.votesRevealed && (
              <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ votingOpen: !votingOpen(run) })}>
                {votingOpen(run) ? <><Icon name="pause" /> סגירת ההצבעה ({Object.keys(run.votes || {}).length} הצביעו)</> : <><Icon name="ballot" /> פתיחת ההצבעה</>}
              </button>
            )}
            {((galleryVisible(run) && photoCount > 0) || s.scoring) && (
              <button className="btn" style={inl} onClick={() => { if (!run.votesRevealed) setRunFields(ANNOUNCE_FIELDS); setShowWinners(true); }}>
                <Icon name="trophy" /> {s.scoring ? (run.votesRevealed ? 'המנצחים' : 'הכרזה על המנצחים') : (run.votesRevealed ? 'מנצחי התמונות' : 'הכרזה על מנצחי התמונות')}
              </button>
            )}
            {run.status === 'running' && <button className="btn btn-secondary" style={inl} onClick={endRun}><Icon name="stop" /> סיום הפעילות</button>}
            {run.status === 'ended' && <button className="btn btn-secondary" style={inl} onClick={startRun}><Icon name="undo" /> החזרה לפעילות</button>}
            <button className="btn btn-secondary" style={inl} disabled={!photoCount} onClick={() => { setDeleteError(''); setConfirmDelete(true); }}>
              <Icon name="trash" /> מחק את כל התמונות של הפעילות
            </button>
          </div>
        </div>

        {run.status === 'lobby' && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 26, fontWeight: 800 }}>{players.length} התחברו</div>
              <div className="dim">מחכים שרוב המשתתפים יתחברו, ואז מתחילים</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {groups.map((g) => {
                const members = Object.entries(run.players || {}).filter(([, p]) => p.groupId === g.id).sort(([, a], [, b]) => (a.joinedAt || 0) - (b.joinedAt || 0));
                return (
                  <div key={g.id} style={{ borderRadius: 14, background: 'var(--surface-strong)', borderRight: `8px solid ${g.color}`, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                      <div style={{ fontWeight: 800, fontSize: 18 }}>{g.name}{groupHostName(g) && <span className="dim" style={{ fontWeight: 400, fontSize: 13 }}> ({groupHostName(g)})</span>}</div>
                      <div style={{ fontWeight: 800, fontSize: 18 }}>{members.length}</div>
                    </div>
                    {members.length ? members.map(([id, m]) => (
                      <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <AvatarBadge avatar={m.avatar} size={30} borderColor={g.color} />
                        <span style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
                      </div>
                    )) : <div className="dim" style={{ fontSize: 13 }}>אף אחד עוד לא התחבר</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {s.pacing === 'host' && run.status === 'running' && (
          <div className="card qh-step" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" disabled={hostIdx <= 0} onClick={() => setRunFields({ hostIndex: hostIdx - 1, stopped: false })} style={inl}><Icon name="chevronRight" /> הקודמת</button>
            <div style={{ flex: 1, textAlign: 'center' }}>
              {hostIdx >= tasks.length ? <div style={{ fontWeight: 800 }}>כל המשימות הוצגו</div> : hostTask ? (
                <>
                  <div className="dim" style={{ fontSize: 13 }}>משימה {hostIdx + 1} מתוך {tasks.length} · <TaskIcons task={hostTask} /></div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{taskAdminTitle(hostTask)}</div>
                  <div className="dim">{groupsDoneOnHostTask} מתוך {groups.length} קבוצות סיימו</div>
                </>
              ) : (
                <>
                  <div className="dim" style={{ fontSize: 13 }}>שלב {hostIdx + 1} מתוך {tasks.length}</div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>כל קבוצה במשימה שלה (מסומנת בטבלה)</div>
                  <div className="dim">{groupsDoneOnHostTask} מתוך {groups.length} קבוצות סיימו</div>
                </>
              )}
            </div>
            <button className="btn" disabled={hostIdx >= tasks.length} onClick={() => setRunFields({ hostIndex: hostIdx + 1, stopped: false })} style={inl}>הבאה <Icon name="chevronLeft" /></button>
          </div>
        )}

        {photoCount > 0 && <ShareGalleryPanel pin={pin} run={run} />}
        <div className="card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'right', padding: 8 }}>משימה</th>
                {groups.map((g) => {
                  const members = players.filter((p) => p.groupId === g.id);
                  return (
                    <th key={g.id} style={{ padding: 8, verticalAlign: 'top', minWidth: 110 }}>
                      <div style={{ fontWeight: 800, borderTop: `6px solid ${g.color}`, paddingTop: 6 }}>{g.name}{groupHostName(g) && <span className="dim" style={{ fontWeight: 400, fontSize: 12 }}> ({groupHostName(g)})</span>}</div>
                      <button type="button" onClick={() => setOpenGroup(g.id)} style={{ ...inl, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 13, marginTop: 2 }}>
                        <Icon name="users" size={15} /> {members.length ? `${members.length} משתתפים` : 'אין משתתפים עדיין'}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {tasks.map((t, i) => (
                <tr key={t.id} style={{ borderTop: '1px solid var(--border)', background: s.pacing === 'host' && sameOrder && i === hostIdx ? 'var(--surface-strong)' : 'none' }}>
                  <td title={taskAdminTitle(t)} style={{ textAlign: 'right', padding: 8, fontSize: 13, whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <TaskIcons task={t} /> <b>{i + 1}</b>
                      {t.adminTitle?.trim() && <span style={{ fontWeight: 600, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.adminTitle}</span>}
                    </div>
                  </td>
                  {groups.map((g) => {
                    const p = run.progress?.[g.id]?.[t.id];
                    const cur = currentTaskIndex(run, g.id);
                    const route = groupRoute(run, g.id);
                    return (
                      <td
                        key={g.id}
                        onClick={() => p && setOpenAnswer({ p, t, g })}
                        style={{ padding: 6, cursor: p ? 'pointer' : 'default', outline: (s.pacing !== 'host' || !sameOrder) && i === cur && run.status === 'running' ? `2px solid ${g.color}` : 'none', borderRadius: 8 }}
                      >
                        {cellContent(p, t)}
                        {!sameOrder && <div className="dim" style={{ fontSize: 11 }}>{p?.skipped ? 'דילגו' : `שלב ${route.indexOf(i) + 1}`}</div>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr style={{ borderTop: '2px solid var(--border)' }}>
                <td style={{ textAlign: 'right', padding: 8, fontWeight: 700 }}>הושלמו</td>
                {groups.map((g) => <td key={g.id} style={{ fontWeight: 700, padding: 8 }}>{completedCount(run, g.id)}/{tasks.length}</td>)}
              </tr>
              {s.scoring && (
                <tr>
                  <td style={{ textAlign: 'right', padding: 8, fontWeight: 700 }}>ניקוד</td>
                  {groups.map((g) => <td key={g.id} style={{ fontWeight: 800, padding: 8 }}>{groupScore(run, g.id, { includeVotes: true })}</td>)}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card pop-in" style={{ maxWidth: 460, width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="title" style={{ fontSize: 22, ...inl }}><Icon name="trash" size={22} /> למחוק את כל התמונות?</div>
            <div>יימחקו {photoCount} תמונות של הפעילות &quot;{run.quest?.title}&quot; (קוד {pin}), כולל קבצי המקור.</div>
            <div style={{ color: 'var(--opt-0)', fontWeight: 700 }}>אי אפשר לשחזר אחרי המחיקה.</div>
            <div className="dim" style={{ fontSize: 13 }}>התשובות לשאלות והטבלה נשארות. רק התמונות נמחקות.</div>
            {deleteError && <div style={{ color: 'var(--opt-0)' }}>{deleteError}</div>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                className="btn"
                disabled={deleting}
                style={{ background: '#dc2626', boxShadow: 'none' }}
                onClick={async () => {
                  setDeleting(true);
                  setDeleteError('');
                  try {
                    await deleteRunPhotos(pin, run);
                    setConfirmDelete(false);
                  } catch (err) {
                    console.error(err);
                    setDeleteError('המחיקה נכשלה. ייתכן שחוקי האחסון עדיין לא מאפשרים מחיקה.');
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                {deleting ? 'מוחק...' : 'כן, למחוק הכל'}
              </button>
              <button className="btn btn-secondary" disabled={deleting} onClick={() => setConfirmDelete(false)}>ביטול</button>
            </div>
          </div>
        </div>
      )}

      {/* Results of the question tasks — only here, on the host screen, opened when the host wants. */}
      {showResults && (() => {
        const ranking = questionRanking(run);
        const anyTimed = tasks.some(taskTimed);
        return (
          <div onClick={() => setShowResults(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div className="card pop-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 720, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div className="title" style={{ fontSize: 30, ...inl, gap: 10 }}><Icon name="trophy" size={30} /> תוצאות השאלות</div>
                <button className="btn btn-secondary" style={inl} title="סגירה" onClick={() => setShowResults(false)}><Icon name="x" /></button>
              </div>
              <div className="dim" style={{ fontSize: 13, textAlign: 'right' }}>
                הדירוג: הכי הרבה תשובות נכונות.{anyTimed ? ' בתיקו — מי שענה נכון הכי מהר בשאלות עם מדידת זמן.' : ''}
              </div>
              <Leaderboard rows={ranking.map((r) => ({
                id: r.group.id, name: r.group.name, color: r.group.color, score: r.correct,
                detail: `ענו על ${r.answered} מתוך ${r.questions}`,
                stats: [
                  { value: r.correct, label: 'נכונות' },
                  ...(anyTimed ? [{ value: formatSeconds(r.correctMs) || '—', label: 'זמן', icon: 'timer' }] : []),
                ],
              }))} />
            </div>
          </div>
        );
      })()}

      {showWinners && <QuestWinners {...winnersProps(run)} onClose={() => setShowWinners(false)} />}

      {openGroup && (() => {
        const g = groups.find((x) => x.id === openGroup);
        if (!g) return null;
        const members = Object.entries(run.players || {}).filter(([, p]) => p.groupId === g.id).sort(([, a], [, b]) => (a.joinedAt || 0) - (b.joinedAt || 0));
        return (
          <div onClick={() => setOpenGroup(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div className="card" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: 420, width: '100%', maxHeight: '90vh', overflowY: 'auto', textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 20, color: g.color }}>{g.name} · {members.length} משתתפים</div>
              {members.length ? members.map(([id, m]) => (
                <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AvatarBadge avatar={m.avatar} size={30} borderColor={g.color} />
                  <span style={{ fontSize: 16 }}>{m.name}</span>
                </div>
              )) : <div className="dim">אין משתתפים עדיין</div>}
              <button type="button" className="btn btn-secondary" onClick={() => setOpenGroup(null)}>סגור</button>
            </div>
          </div>
        );
      })()}

      {openAnswer && (
        <div onClick={() => setOpenAnswer(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: 700, width: '100%', maxHeight: '90vh', overflowY: 'auto', textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontWeight: 800, color: openAnswer.g.color }}>{openAnswer.g.name}</div>
            <div style={{ fontWeight: 700, fontSize: 20 }}>{taskAdminTitle(openAnswer.t)}</div>
            {openAnswer.t.adminImageURL && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src={openAnswer.t.adminImageURL} alt="" style={{ width: 90, height: 60, objectFit: 'cover', borderRadius: 8 }} />
                <span className="dim" style={{ fontSize: 13 }}><Icon name="lock" size={13} /> תמונת המשימה (רק למנהל)</span>
              </div>
            )}
            {openAnswer.t.stages.map((st, i) => {
              const p = run.progress?.[openAnswer.g.id]?.[openAnswer.t.id] || openAnswer.p;
              const e = stageEntry(p, st);
              // Open answers have no answer key: with scoring on, the host marks them.
              const canMark = s.scoring && st.questionKind === 'open' && !!p?.s?.[st.id]?.answer;
              const mark = (correct) => dbUpdate(`${runPath(pin)}/${stagePath(openAnswer.g.id, openAnswer.t.id, st.id)}/answer`, { correct });
              const head = <div className="dim" style={{ fontSize: 13, fontWeight: 700, ...inl, justifyContent: 'flex-start' }}>שלב {i + 1} · <Icon name={st.type} size={14} color="#FFD84D" /> {STAGE_TYPES[st.type].label}</div>;
              return (
                <div key={st.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--surface-strong)', borderRadius: 12, padding: 12 }}>
                  {head}
                  {st.type === 'riddle' && (
                    <>
                      {st.imageURL && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img src={st.imageURL} alt="" style={{ width: 90, height: 60, objectFit: 'cover', borderRadius: 8 }} />
                          <span className="dim" style={{ fontSize: 13 }}>המקום{st.imageHidden ? ' (רק למנהל)' : ''}</span>
                        </div>
                      )}
                      {e.arrived
                        ? <div style={{ fontSize: 15 }}>לחצו &quot;הגענו!&quot; ב-{new Date(e.arrived.at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })} ({e.arrived.playerName})</div>
                        : <div className="dim">עוד לא הגיעו</div>}
                      {e.arrived && st.timed && stageMs(e) != null && <div style={{ fontSize: 16 }}><Icon name="timer" size={16} /> הגיעו תוך {formatSeconds(stageMs(e))}</div>}
                    </>
                  )}
                  {st.type === 'photo' && (
                    <>
                      {e.photo?.photoURL && <img src={e.photo.photoURL} alt="" style={{ width: '100%', maxHeight: '50vh', objectFit: 'contain', borderRadius: 12 }} />}
                      {e.photo?.caption && <div style={{ fontSize: 18, fontWeight: 700 }}>“{e.photo.caption}”</div>}
                      {e.photo?.photoDeleted && <div className="dim">התמונה נמחקה</div>}
                      {e.photo && st.timed && stageMs(e) != null && <div style={{ fontSize: 16 }}><Icon name="timer" size={16} /> צילמו תוך {formatSeconds(stageMs(e))}</div>}
                      {e.photo ? <div className="dim" style={{ fontSize: 13 }}>תמונה: {e.photo.playerName}</div> : <div className="dim">עוד לא העלו תמונה</div>}
                    </>
                  )}
                  {st.type === 'question' && (
                    <>
                      <div style={{ fontSize: 15 }}>{st.text}</div>
                      {e.answer?.answerText && <div style={{ fontSize: 18 }}>{e.answer.answerText}</div>}
                      {canMark && (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className="dim" style={{ fontSize: 13 }}>לניקוד:</span>
                          <button type="button" className={e.answer.correct === true ? 'btn' : 'btn btn-secondary'} style={{ ...inl, fontSize: 14, padding: '6px 14px' }} onClick={() => mark(e.answer.correct === true ? null : true)}><Icon name="checkCircle" size={16} /> נכון</button>
                          <button type="button" className={e.answer.correct === false ? 'btn' : 'btn btn-secondary'} style={{ ...inl, fontSize: 14, padding: '6px 14px' }} onClick={() => mark(e.answer.correct === false ? null : false)}><Icon name="xCircle" size={16} /> לא נכון</button>
                        </div>
                      )}
                      {e.firstTry && <div className="dim" style={{ fontSize: 15 }}>ניסיון ראשון (שגוי): {st.options?.[e.firstTry.answerIndex]}</div>}
                      {st.questionKind !== 'open' && e.answer?.answerIndex != null && (
                        <div style={{ fontSize: 18, ...inl, justifyContent: 'flex-start' }}>{st.options?.[e.answer.answerIndex]} <Icon name={e.answer.correct ? 'checkCircle' : 'xCircle'} size={20} color={e.answer.correct ? GREEN : RED} /></div>
                      )}
                      {e.answer && st.timed && questionMs(e) != null && <div style={{ fontSize: 16 }}><Icon name="timer" size={16} /> ענו תוך {formatSeconds(questionMs(e))}</div>}
                      {e.answer ? <div className="dim" style={{ fontSize: 13 }}>תשובה: {e.answer.playerName}</div> : <div className="dim">עוד לא ענו</div>}
                    </>
                  )}
                </div>
              );
            })}          </div>
        </div>
      )}
    </div>
  );
}

export default function QuestHost() {
  const [searchParams] = useSearchParams();
  const hasPin = !!searchParams.get('pin');
  // ?event=new -> new event form (&game=kind:id preselects a game); ?event=<id> -> event page; &edit=1 -> edit form
  const eventId = searchParams.get('event');
  const editing = searchParams.get('edit') === '1';
  const gallery = searchParams.get('gallery') === '1';
  const crumbs = hasPin ? ['אירועים', 'מסך מנחה'] : eventId === 'new' ? ['אירועים', 'אירוע חדש'] : eventId ? ['אירועים', editing ? 'עריכת אירוע' : gallery ? 'גלריית אירוע' : 'אירוע'] : ['אירועים'];
  let body = <MyEvents />;
  if (hasPin) body = <QuestHostInner />;
  else if (eventId === 'new') body = <EventForm preselect={searchParams.get('game')} />;
  else if (eventId) body = editing ? <EventForm key={eventId} eventId={eventId} /> : gallery ? <EventGallery key={eventId} eventId={eventId} /> : <EventPage key={eventId} eventId={eventId} />;
  return (
    <AccountGate badge={false}>
      <AppFrame title="אירועים" crumbs={crumbs}>
        {body}
      </AppFrame>
    </AccountGate>
  );
}
