import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, ListRow, LiveBanner, Notice, PageHeader, RowList } from '../ui';
import { dbWatch, questsPath, quizzesPath } from '../data/index.js';
import { isRunLive, useGameRuns } from '../utils/useGameRuns.js';

// "אירועים" with no event opened: events running now on top, then every game that has been run
// before, newest first. Opening one goes to its host screen.
const when = (t) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
const asList = (val) => Object.entries(val || {}).map(([id, v]) => ({ id, ...v }));

export default function MyEvents() {
  const nav = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [quests, setQuests] = useState([]);
  useEffect(() => dbWatch(quizzesPath(), (s) => setQuizzes(asList(s.val()))), []);
  useEffect(() => dbWatch(questsPath(), (s) => setQuests(asList(s.val())), () => setQuests([])), []);
  const games = useMemo(() => [...quests.map((q) => ({ ...q, kind: 'quest' })), ...quizzes.map((q) => ({ ...q, kind: 'quiz' }))], [quizzes, quests]);
  const runs = useGameRuns(games);
  const runOf = (g) => runs[`${g.kind}:${g.joinCode}`];
  const events = games.filter((g) => runOf(g)?.createdAt).sort((a, b) => runOf(b).createdAt - runOf(a).createdAt);
  const live = events.filter((g) => isRunLive(g.kind, runOf(g)));
  const past = events.filter((g) => !isRunLive(g.kind, runOf(g)));

  const open = (g) => {
    if (g.kind === 'quest') { nav(`/quest-host?pin=${g.joinCode}`); return; }
    localStorage.setItem('quiz_presenter_pin', g.joinCode);
    nav('/present');
  };
  const row = (g) => (
    <ListRow key={`${g.kind}:${g.id}`} icon={g.kind === 'quest' ? 'riddle' : 'question'} cover={g.coverImageURL} title={g.title || 'בלי שם'}
      subtitle={`הופעל ${when(runOf(g).createdAt)} · קוד ${g.joinCode}`}
      trailing={<Badge tone="accent">{g.kind === 'quest' ? 'מסע' : 'טריוויה'}</Badge>} onClick={() => open(g)} />
  );

  return (
    <>
      <PageHeader title="אירועים" subtitle={live.length ? `${live.length} פעילים עכשיו` : 'אין אירוע פעיל כרגע'} />
      {live.map((g) => (
        <LiveBanner key={`${g.kind}:${g.id}`} title={g.title} subtitle={`אירוע פעיל · קוד ${g.joinCode}`} action={<Button size="sm" icon="play" onClick={() => open(g)}>למסך המנחה</Button>} />
      ))}
      {past.length > 0 ? <RowList>{past.map(row)}</RowList> : !live.length && <Notice>עוד לא הופעל אירוע. מפעילים משחק מתוך העורך שלו.</Notice>}
    </>
  );
}
