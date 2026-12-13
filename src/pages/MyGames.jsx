import { useEffect, useMemo, useState } from 'react';
import AppFrame from '../components/AppFrame.jsx';
import { Badge, Button, ListRow, Menu, Modal, Notice, PageHeader, RowList } from '../ui';
import { dbWatch, runPath, sessionPath } from '../data/index.js';
import { duplicateItem } from '../utils/duplicate.js';
import { gameStatus, STATUS_LABEL, STATUS_TONE } from '../utils/gameStatus.js';

// "המשחקים שלי": every game of the signed-in user in one list. A row = cover, name, size, last event,
// type and state. Opening a row opens the existing editor (the owner screen passes the openers).
const FILTERS = [
  { id: 'all', label: 'הכול' },
  { id: 'ready', label: 'מוכנים' },
  { id: 'draft', label: 'טיוטות' },
  { id: 'archived', label: 'בארכיון' },
];

const plural = (n, one, many) => (n === 1 ? one : `${n} ${many}`);

// Start date of each game's last run, keyed by join code (the run is stored under it). Live events belong to the events screen, not here.
function useRuns(games) {
  const key = games.filter((g) => g.joinCode).map((g) => `${g.kind}:${g.joinCode}`).join(',');
  const [runs, setRuns] = useState({});
  useEffect(() => {
    const stops = key.split(',').filter(Boolean).flatMap((k) => {
      const [kind, code] = k.split(':');
      const base = kind === 'quest' ? runPath(code) : sessionPath(code);
      return [dbWatch(`${base}/createdAt`, (snap) => setRuns((r) => ({ ...r, [k]: { createdAt: snap.val() } })))];
    });
    return () => stops.forEach((stop) => stop());
  }, [key]);
  return runs;
}

const when = (t) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });

export default function MyGames({ quizzes, quests, questsError, filter, onFilter, onOpenQuiz, onOpenQuest, onSettings, onAddQuiz, onAddQuest }) {
  const [chooser, setChooser] = useState(false);
  const games = useMemo(() => [
    ...quests.map((q) => ({ ...q, kind: 'quest' })),
    ...quizzes.map((q) => ({ ...q, kind: 'quiz' })),
  ].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), [quizzes, quests]);
  const runs = useRuns(games);
  const runOf = (g) => runs[`${g.kind}:${g.joinCode}`] || {};

  const counts = { all: games.length, ready: 0, draft: 0, archived: 0 };
  games.forEach((g) => { counts[gameStatus(g)] += 1; });
  const shown = filter === 'all' ? games : games.filter((g) => gameStatus(g) === filter);

  const open = (g) => (g.kind === 'quest' ? onOpenQuest(g) : onOpenQuiz(g));
  const sizeOf = (g) => (g.kind === 'quest' ? plural((g.tasks || []).length, 'משימה אחת', 'משימות') : plural((g.questions || []).length, 'שאלה אחת', 'שאלות'));
  const lastOf = (g) => (runOf(g).createdAt ? `אירוע אחרון ${when(runOf(g).createdAt)}` : 'עוד לא הופעל');

  const sub = { items: FILTERS.map((f) => ({ ...f, count: counts[f.id] })), current: filter, onSelect: onFilter };
  const choose = (fn) => { setChooser(false); fn(); };

  return (
    <AppFrame title="המשחקים שלי" crumbs={['המשחקים שלי', FILTERS.find((f) => f.id === filter).label]} sub={sub} actions={<Button icon="plus" onClick={() => setChooser(true)}>משחק חדש</Button>}>
      <PageHeader title="המשחקים שלי" subtitle={plural(counts.all, 'משחק אחד', 'משחקים')} />

      {questsError && <Notice tone="warning">אין גישה לפעילויות המסע. המסעות לא יוצגו כאן עד שחוקי מסד הנתונים יעודכנו. הטריוויה לא מושפעת.</Notice>}

      {shown.length > 0 ? (
        <RowList>
          {shown.map((g) => (
            <ListRow
              key={`${g.kind}:${g.id}`}
              icon={g.kind === 'quest' ? 'riddle' : 'question'}
              cover={g.coverImageURL}
              title={g.title || 'בלי שם'}
              subtitle={`${sizeOf(g)} · ${lastOf(g)}`}
              trailing={<><Badge tone="accent">{g.kind === 'quest' ? 'מסע' : 'טריוויה'}</Badge><Badge tone={STATUS_TONE[gameStatus(g)]}>{STATUS_LABEL[gameStatus(g)]}</Badge></>}
              onClick={() => open(g)}
              menu={(
                <Menu label={`עוד פעולות: ${g.title}`} items={[
                  { label: 'עריכה', icon: 'edit', onClick: () => open(g) },
                  { label: 'הגדרות', icon: 'settings', onClick: () => onSettings(g) },
                  { label: 'שכפול', icon: 'copy', onClick: () => duplicateItem(g.kind, g.id).catch((e) => { console.error(e); alert('השכפול נכשל'); }) },
                ]} />
              )}
            />
          ))}
        </RowList>
      ) : (
        <Notice>{counts.all ? 'אין כאן משחקים בסטטוס הזה.' : 'עוד אין משחקים. אפשר להתחיל ב"משחק חדש".'}</Notice>
      )}

      <Modal open={chooser} title="משחק חדש" onClose={() => setChooser(false)}>
        <RowList>
          <ListRow icon="question" title="טריוויה" subtitle="שאלות ותשובות, כולם מצטרפים מהטלפון" onClick={() => choose(onAddQuiz)} />
          <ListRow icon="riddle" title="מסע" subtitle="משימות וצילום, בקבוצות" onClick={() => choose(onAddQuest)} />
        </RowList>
      </Modal>
    </AppFrame>
  );
}
