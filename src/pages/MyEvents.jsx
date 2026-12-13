import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, ListRow, LiveBanner, Notice, PageHeader, RowList, Section } from '../ui';
import { watchMyEvents, effectiveStatus, eventBucket, sortedSlots, hasStarted, AUTO_END_MS } from '../data/index.js';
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
    </>
  );
}
