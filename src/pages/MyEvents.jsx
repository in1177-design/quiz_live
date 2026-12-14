import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, ListRow, LiveBanner, Modal, Notice, PageHeader, RowList, Section } from '../ui';
import { watchMyEvents, effectiveStatus, eventBucket, sortedSlots, hasStarted, AUTO_END_MS, planLegacyMigration, migrateLegacyRun } from '../data/index.js';
import { isRunLive, useGameRuns } from '../utils/useGameRuns.js';
import { useMyGames } from '../utils/useMyGames.js';

// "אירועים" with no event opened: live events on top, then today, upcoming and past (events/{uid}).
// Runs from before events existed (sessions/, questRuns/) stay listed at the bottom until they are
// copied into events.
export const EVENT_STATUS_LABEL = { draft: 'טיוטה', scheduled: 'מתוכנן', live: 'חי', ended: 'הסתיים', archived: 'בארכיון' };
export const EVENT_STATUS_TONE = { draft: 'neutral', scheduled: 'primary', live: 'success', ended: 'neutral', archived: 'neutral' };

// Label + tone for an event's badge. A dated event whose day passed without being started reads
// "לא הופעל" rather than "מתוכנן".
export function statusView(e, now = Date.now()) {
  const st = effectiveStatus(e, now);
  if ((st === 'draft' || st === 'scheduled') && !hasStarted(e) && eventBucket(e, now) === 'past') return { label: 'לא הופעל', tone: 'neutral' };
  return { label: EVENT_STATUS_LABEL[st], tone: EVENT_STATUS_TONE[st] };
}

const dateText = (d) => { const [y, m, day] = String(d).split('-'); return `${Number(day)}.${Number(m)}.${y.slice(2)}`; };
export const eventWhen = (e) => (e.date ? `${dateText(e.date)}${e.time ? `, ${e.time}` : ''}` : 'בלי תאריך');
const when = (t) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
const plural = (n) => (n === 1 ? 'משחק אחד' : `${n} משחקים`);

export default function MyEvents() {
  const nav = useNavigate();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => watchMyEvents(setEvents, () => { setError(true); setEvents([]); }), []);

  const now = Date.now();
  const groups = useMemo(() => {
    const g = { today: [], upcoming: [], past: [], archived: [] };
    (events || []).forEach((e) => g[eventBucket(e, now)].push(e));
    g.upcoming.reverse();   // nearest first
    return g;
  }, [events]);
  const live = (events || []).filter((e) => effectiveStatus(e, now) === 'live');

  // Old runs (before events)
  const games = useMyGames();
  const runs = useGameRuns(games);
  const runOf = (g) => runs[`${g.kind}:${g.joinCode}`];
  // Old runs never close by themselves; like events, treat one as live only in its first 24 hours.
  const oldLive = (g) => isRunLive(g.kind, runOf(g)) && now - runOf(g).createdAt < AUTO_END_MS;
  // Old runs already copied into an event (its summary keeps the old code): shown greyed out, with the event's name.
  const attachedTo = useMemo(() => {
    const m = {};
    (events || []).forEach((e) => Object.values(e.summary || {}).forEach((s) => { if (s?.legacyPin) m[`${s.kind}:${s.legacyPin}`] = e; }));
    return m;
  }, [events]);
  const oldRuns = games.filter((g) => runOf(g)?.createdAt).sort((a, b) => runOf(b).createdAt - runOf(a).createdAt);
  // Moving the old runs into events: a dry run lists what would be created, then a copy on request.
  const [plan, setPlan] = useState(null);      // null = closed; 'loading'; or the list
  const [moved, setMoved] = useState(null);    // null = not started; n = done so far
  const [moveError, setMoveError] = useState('');
  const list = Array.isArray(plan) ? plan : [];
  const todo = list.filter((p) => !p.skip);
  const openPlan = async () => { setPlan('loading'); setMoved(null); setMoveError(''); try { setPlan(await planLegacyMigration(games)); } catch (e) { console.error(e); setMoveError('לא הצלחתי לקרוא את ההפעלות'); } };
  const runMigration = async () => {
    setMoved(0); setMoveError('');
    for (let i = 0; i < todo.length; i++) {
      try { await migrateLegacyRun(todo[i]); } catch (e) { console.error(e); setMoveError(`ההעברה נעצרה ב"${todo[i].title}"`); return; }
      setMoved(i + 1);
    }
  };
  const openOld = (g) => {
    if (g.kind === 'quest') { nav(`/quest-host?pin=${g.joinCode}`); return; }
    localStorage.setItem('quiz_presenter_pin', g.joinCode);
    nav('/present');
  };

  const open = (e) => nav(`/quest-host?event=${e.id}`);
  const row = (e) => {
    const sv = statusView(e, now);
    return (
      <ListRow key={e.id} icon="calendar" cover={e.coverImage} title={e.name || 'אירוע בלי שם'}
        subtitle={[eventWhen(e), plural(sortedSlots(e).length), `קוד ${e.joinCode}`].join(' · ')}
        trailing={<Badge tone={sv.tone}>{sv.label}</Badge>} onClick={() => open(e)} />
    );
  };
  const block = (title, list) => list.length > 0 && <Section title={title}><RowList>{list.map(row)}</RowList></Section>;
  const count = (events || []).length - groups.archived.length;

  return (
    <>
      <PageHeader title="אירועים" subtitle={live.length ? `${live.length} פעילים עכשיו` : count === 1 ? 'אירוע אחד' : count ? `${count} אירועים` : 'עוד אין אירועים'}>
        <Button icon="plus" onClick={() => nav('/quest-host?event=new')}>אירוע חדש</Button>
      </PageHeader>
      {error && <Notice tone="warning">אין גישה לרשימת האירועים. כללי מסד הנתונים לאירועים עוד לא פורסמו.</Notice>}
      {live.map((e) => (
        <LiveBanner key={e.id} title={e.name} subtitle={`אירוע חי · קוד ${e.joinCode}`} action={<Button size="sm" icon="play" onClick={() => open(e)}>לאירוע</Button>} />
      ))}
      {oldRuns.filter((g) => oldLive(g)).map((g) => (
        <LiveBanner key={`old:${g.kind}:${g.id}`} title={g.title} subtitle={`הפעלה פעילה · קוד ${g.joinCode}`} action={<Button size="sm" icon="play" onClick={() => openOld(g)}>למסך המנחה</Button>} />
      ))}
      {events === null ? <Notice>טוען…</Notice> : (
        <>
          {block('היום', groups.today.filter((e) => !live.includes(e)))}
          {block('קרובים', groups.upcoming)}
          {block('עברו', groups.past)}
          {block('בארכיון', groups.archived)}
          {!count && !error && <Notice>עוד לא נוצר אירוע. "אירוע חדש" מתחיל מכאן, או "הפעלה באירוע חדש" מתוך משחק.</Notice>}
        </>
      )}
      {oldRuns.length > 0 && (
        <Section title="הפעלות מלפני האירועים">
          <div style={{ marginBottom: 'var(--space-3)' }}>
            <Button size="sm" variant="secondary" icon="download" onClick={openPlan}>העברה לאירועים</Button>
          </div>
          <RowList>
            {oldRuns.map((g) => {
              const ev = attachedTo[`${g.kind}:${g.joinCode}`];
              return (
                <ListRow key={`${g.kind}:${g.id}`} muted={!!ev} icon={g.kind === 'quest' ? 'riddle' : 'question'} cover={g.coverImageURL} title={g.title || 'בלי שם'}
                  subtitle={[`הופעל ${when(runOf(g).createdAt)}`, ev ? `צורף לאירוע "${ev.name || 'בלי שם'}"` : `קוד ${g.joinCode}`].join(' · ')}
                  trailing={<>{oldLive(g) && <Badge tone="success">פעיל</Badge>}<Badge tone={ev ? 'neutral' : 'accent'}>{g.kind === 'quest' ? 'מסע' : 'טריוויה'}</Badge></>}
                  onClick={() => (ev ? open(ev) : openOld(g))} />
              );
            })}
          </RowList>
        </Section>
      )}
      <Modal open={plan !== null} title="העברת ההפעלות לאירועים" onClose={() => { if (moved === null || moved >= todo.length || moveError) setPlan(null); }}>
        {plan === 'loading' && !moveError ? <Notice>בודקת…</Notice> : (
          <>
            <Notice>
              {moved === null
                ? (todo.length ? `ייווצרו ${todo.length === 1 ? 'אירוע אחד' : `${todo.length} אירועים`}, אחד לכל הפעלה: בשם המשחק, בתאריך ההפעלה, במצב "הסתיים". ההפעלות הישנות לא משתנות.` : 'אין הפעלות להעברה.')
                : moved >= todo.length ? `הועברו ${moved} הפעלות. הן מופיעות עכשיו תחת "עברו".` : `מעבירה… ${moved}/${todo.length}`}
            </Notice>
            {moveError && <Notice tone="warning">{moveError}</Notice>}
            <RowList>
              {list.map((p) => (
                <ListRow key={`${p.kind}:${p.pin}`} muted={!!p.skip} icon={p.kind === 'quest' ? 'riddle' : 'question'} title={p.title || 'בלי שם'}
                  subtitle={[`הופעל ${when(p.createdAt)}`, p.players === 1 ? 'משתתף אחד' : `${p.players} משתתפים`, p.skip === 'attached' ? 'כבר באירוע' : p.skip === 'live' ? 'עדיין פעילה, תועבר מחר' : null].filter(Boolean).join(' · ')} />
              ))}
            </RowList>
            {moved === null && todo.length > 0 && (
              <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                <Button icon="download" onClick={runMigration}>העברה</Button>
                <Button variant="ghost" onClick={() => setPlan(null)}>ביטול</Button>
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  );
}
