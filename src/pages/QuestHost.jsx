import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ref, onValue, update } from 'firebase/database';
import { db } from '../firebase.js';
import PasswordGate from '../components/PasswordGate.jsx';
import QuestWinners from '../components/QuestWinners.jsx';
import JoinLinkPanel from '../components/JoinLinkPanel.jsx';
import { Icon, StageChain, Medal } from '../components/QuestIcons.jsx';
import { questSettings, currentTaskIndex, groupScore, galleryVisible, questJoinUrl, runPhotos, deleteRunPhotos, runTasks, taskDone, completedCount, taskHasQuestion, taskTimed, taskAdminTitle, stageEntry, STAGE_TYPES, questionMs, formatSeconds, questionRanking, votingOpen, voteCounts } from '../utils/questRun.js';

// One cell of the team × task table: one mark per stage, in order — 📍 arrived, the photo
// thumbnail, ✅/❌ (+ time). A stage not reached yet shows faint.
function stageMark(stage, e, key) {
  const faint = (name, title) => <span key={key} title={title} style={{ opacity: 0.35, display: 'inline-flex' }}><Icon name={name} size={20} /></span>;
  if (stage.type === 'riddle') return e.arrived ? <span key={key} title="לחצו הגענו" style={{ display: 'inline-flex' }}><Icon name="riddle" size={22} color={GREEN} /></span> : faint('riddle', 'עוד לא לחצו הגענו');
  if (stage.type === 'photo') {
    if (!e.photo) return faint('photo', 'עוד לא העלו תמונה');
    if (e.photo.photoDeleted) return faint('trash', 'התמונה נמחקה');
    return <img key={key} src={e.photo.previewURL || e.photo.photoURL} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8, display: 'block' }} />;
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
  const pin = searchParams.get('pin') || '';
  const [run, setRun] = useState(undefined);
  const [openAnswer, setOpenAnswer] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [showWinners, setShowWinners] = useState(false);

  useEffect(() => {
    if (!pin) return undefined;
    return onValue(ref(db, `questRuns/${pin}`), (snap) => setRun(snap.val()), (err) => { console.error(err); setRun(null); });
  }, [pin]);

  if (!pin) return <div className="screen"><div className="card">חסר קוד פעילות בכתובת.</div></div>;
  if (run === undefined) return <div className="screen"><div className="dim">טוען...</div></div>;
  if (!run) return <div className="screen"><div className="card">לא נמצאה פעילות עם הקוד {pin}.</div></div>;

  const s = questSettings(run.quest);
  const groups = run.quest?.groups || [];
  const tasks = runTasks(run);
  const players = Object.values(run.players || {});
  const runRef = ref(db, `questRuns/${pin}`);
  const setRunFields = (fields) => update(runRef, fields);

  const photoCount = runPhotos(run).length;
  const hasQuestions = tasks.some(taskHasQuestion);
  const hostIdx = run.hostIndex || 0;
  const hostTask = tasks[hostIdx];
  const groupsDoneOnHostTask = hostTask ? groups.filter((g) => taskDone(hostTask, run.progress?.[g.id]?.[hostTask.id])).length : 0;

  function endRun() {
    if (!confirm('לסיים את הפעילות? המשתתפים יראו מסך סיום.')) return;
    setRunFields({ status: 'ended', galleryRevealed: true });
  }

  return (
    <div className="screen">
      <div style={{ width: '100%', maxWidth: 1200, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Back to the admin list (the run keeps going; the host can come back via "הפעל פעילות"). RTL: back points right. */}
        <Link to="/admin" className="btn btn-secondary" style={{ ...inl, alignSelf: 'flex-start', textDecoration: 'none' }}>
          <Icon name="chevronRight" /> חזרה לניהול
        </Link>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          {run.quest?.coverImageURL && <img src={run.quest.coverImageURL} alt="" style={{ width: 200, height: 136, objectFit: 'cover', borderRadius: 12 }} />}
          <div style={{ flex: 1, minWidth: 240, textAlign: 'right' }}>
            <div className="title" style={{ fontSize: 28 }}>{run.quest?.title}</div>
            <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>קוד הצטרפות: <span style={{ letterSpacing: 3 }}>{pin}</span></div>
            <div className="dim" style={{ fontSize: 13, marginTop: 6 }}>
              {players.length} משתתפים · {s.pacing === 'host' ? 'המנחה מקדם' : 'כל קבוצה בקצב שלה'} · {s.scoring ? 'עם ניקוד' : 'בלי ניקוד'} · גלריה {s.galleryReveal === 'live' ? 'בזמן אמת לכולם' : (run.galleryRevealed ? 'נחשפה לכולם' : 'כל קבוצה רואה רק את שלה')}
            </div>
            <JoinLinkPanel url={questJoinUrl(pin)} qrSize={110} style={{ marginTop: 12 }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {run.status === 'lobby' && <button className="btn" style={inl} onClick={() => setRunFields({ status: 'running' })}><Icon name="play" /> התחלת הפעילות</button>}
            {run.status === 'running' && <button className="btn btn-secondary" style={inl} onClick={endRun}><Icon name="stop" /> סיום הפעילות</button>}
            {run.status === 'ended' && <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ status: 'running' })}><Icon name="undo" /> החזרה לפעילות</button>}
            {s.galleryReveal === 'end' && (
              <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ galleryRevealed: !run.galleryRevealed })}>
                {run.galleryRevealed ? <><Icon name="eyeOff" /> הסתרת הגלריה</> : <><Icon name="eye" /> חשיפת הגלריה</>}
              </button>
            )}
            <button className="btn btn-secondary" style={inl} disabled={!photoCount} onClick={() => { setDeleteError(''); setConfirmDelete(true); }}>
              <Icon name="trash" /> מחק את כל התמונות של הפעילות
            </button>
            <Link to={`/gallery?pin=${pin}`} className="btn btn-secondary" style={{ ...inl, textDecoration: 'none' }}>
              <Icon name="image" /> פתיחת הגלריה
            </Link>
            {hasQuestions && <button className="btn btn-secondary" style={inl} onClick={() => setShowResults(true)}><Icon name="trophy" /> תוצאות השאלות</button>}
            {/* Photo contest: voting opens with the gallery reveal; the announcement shows the counts to everyone. */}
            {galleryVisible(run) && photoCount > 0 && !run.votesRevealed && (
              <button className="btn btn-secondary" style={inl} onClick={() => setRunFields({ votingOpen: !votingOpen(run) })}>
                {votingOpen(run) ? <><Icon name="pause" /> סגירת ההצבעה ({Object.keys(run.votes || {}).length} הצביעו)</> : <><Icon name="ballot" /> פתיחת ההצבעה</>}
              </button>
            )}
            {galleryVisible(run) && photoCount > 0 && (
              <button className="btn" style={inl} onClick={() => { if (!run.votesRevealed) setRunFields({ votesRevealed: true, votingOpen: false }); setShowWinners(true); }}>
                <Icon name="trophy" /> {run.votesRevealed ? 'מנצחי התמונות' : 'הכרזה על מנצחי התמונות'}
              </button>
            )}
          </div>
        </div>

        {s.pacing === 'host' && run.status === 'running' && (
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" disabled={hostIdx <= 0} onClick={() => setRunFields({ hostIndex: hostIdx - 1 })} style={inl}><Icon name="chevronRight" /> הקודמת</button>
            <div style={{ flex: 1, textAlign: 'center' }}>
              {hostTask ? (
                <>
                  <div className="dim" style={{ fontSize: 13 }}>משימה {hostIdx + 1} מתוך {tasks.length} · <TaskIcons task={hostTask} /></div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{taskAdminTitle(hostTask)}</div>
                  <div className="dim">{groupsDoneOnHostTask} מתוך {groups.length} קבוצות סיימו</div>
                </>
              ) : <div style={{ fontWeight: 800 }}>כל המשימות הוצגו</div>}
            </div>
            <button className="btn" disabled={hostIdx >= tasks.length} onClick={() => setRunFields({ hostIndex: hostIdx + 1 })} style={inl}>הבאה <Icon name="chevronLeft" /></button>
          </div>
        )}

        <div className="card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'right', padding: 8 }}>קבוצה</th>
                {tasks.map((t, i) => (
                  <th key={t.id} title={taskAdminTitle(t)} style={{ padding: 8, fontSize: 13, background: s.pacing === 'host' && i === hostIdx ? 'var(--surface-strong)' : 'none' }}>
                    <div style={inl}><TaskIcons task={t} /> {i + 1}</div>
                    {t.adminTitle?.trim() && <div style={{ fontWeight: 600, maxWidth: 140, margin: '2px auto 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.adminTitle}</div>}
                  </th>
                ))}
                <th style={{ padding: 8 }}>הושלמו</th>
                {s.scoring && <th style={{ padding: 8 }}>ניקוד</th>}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const members = players.filter((p) => p.groupId === g.id);
                const done = completedCount(run, g.id);
                const cur = currentTaskIndex(run, g.id);
                return (
                  <tr key={g.id} style={{ borderTop: '1px solid var(--border)' }}>
                    <td style={{ textAlign: 'right', padding: 8 }}>
                      <div style={{ fontWeight: 800, borderRight: `6px solid ${g.color}`, paddingRight: 8 }}>{g.name}</div>
                      <div className="dim" style={{ fontSize: 12, paddingRight: 14 }}>{members.length ? members.map((m) => m.name).join(', ') : 'אין משתתפים עדיין'}</div>
                    </td>
                    {tasks.map((t, i) => {
                      const p = run.progress?.[g.id]?.[t.id];
                      return (
                        <td
                          key={t.id}
                          onClick={() => p && setOpenAnswer({ p, t, g })}
                          style={{ padding: 6, cursor: p ? 'pointer' : 'default', outline: s.pacing !== 'host' && i === cur && run.status === 'running' ? `2px solid ${g.color}` : 'none', borderRadius: 8 }}
                        >
                          {cellContent(p, t)}
                        </td>
                      );
                    })}
                    <td style={{ fontWeight: 700 }}>{done}/{tasks.length}</td>
                    {s.scoring && <td style={{ fontWeight: 800 }}>{groupScore(run, g.id)}</td>}
                  </tr>
                );
              })}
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
              {ranking.map((r, i) => (
                <div key={r.group.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', borderRadius: 14, background: 'var(--surface-strong)', borderRight: `8px solid ${r.group.color}` }}>
                  <div style={{ width: 48, display: 'flex', justifyContent: 'center' }}><Medal place={i + 1} size={38} /></div>
                  <div style={{ flex: 1, textAlign: 'right' }}>
                    <div style={{ fontSize: 22, fontWeight: 800 }}>{r.group.name}</div>
                    <div className="dim" style={{ fontSize: 13 }}>ענו על {r.answered} מתוך {r.questions}</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 26, fontWeight: 900 }}>{r.correct}</div>
                    <div className="dim" style={{ fontSize: 12 }}>נכונות</div>
                  </div>
                  {anyTimed && (
                    <div style={{ textAlign: 'center', minWidth: 80 }}>
                      <div style={{ fontSize: 20, fontWeight: 800 }}>{formatSeconds(r.correctMs) || '—'}</div>
                      <div className="dim" style={{ fontSize: 12 }}><Icon name="timer" size={12} /> זמן</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {showWinners && <QuestWinners photos={runPhotos(run)} counts={voteCounts(run)} groups={groups} onClose={() => setShowWinners(false)} />}

      {openAnswer && (
        <div onClick={() => setOpenAnswer(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: 700, width: '100%', maxHeight: '90vh', overflowY: 'auto', textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontWeight: 800, color: openAnswer.g.color }}>{openAnswer.g.name}</div>
            <div style={{ fontWeight: 700, fontSize: 20 }}>{taskAdminTitle(openAnswer.t)}</div>
            {openAnswer.t.stages.map((st, i) => {
              const e = stageEntry(openAnswer.p, st);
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
                    </>
                  )}
                  {st.type === 'photo' && (
                    <>
                      {e.photo?.photoURL && <img src={e.photo.photoURL} alt="" style={{ width: '100%', maxHeight: '50vh', objectFit: 'contain', borderRadius: 12 }} />}
                      {e.photo?.caption && <div style={{ fontSize: 18, fontWeight: 700 }}>“{e.photo.caption}”</div>}
                      {e.photo?.photoDeleted && <div className="dim">התמונה נמחקה</div>}
                      {e.photo ? <div className="dim" style={{ fontSize: 13 }}>תמונה: {e.photo.playerName}</div> : <div className="dim">עוד לא העלו תמונה</div>}
                    </>
                  )}
                  {st.type === 'question' && (
                    <>
                      <div style={{ fontSize: 15 }}>{st.text}</div>
                      {e.answer?.answerText && <div style={{ fontSize: 18 }}>{e.answer.answerText}</div>}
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
  return (
    <PasswordGate label="מסך מנחה">
      <QuestHostInner />
    </PasswordGate>
  );
}
