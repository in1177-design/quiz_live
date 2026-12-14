// Ranking components: Medal, Podium, Leaderboard, FinalResults. One page each in the style guide.
import { Icon, Button, IconButton, Toggle, Switch, Input, TextArea, Card, Section, Badge, Modal, AnswerTile, Menu, MoveButtons, ChoiceList, Medal, Podium, Leaderboard, FinalResults, ListRow, RowList, LiveBanner } from '../../ui';
import { row, grid } from './shared.js';
import { DEMO_PLAYERS, DEMO_TEAMS } from './shared.js';

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: "medal", order: 35, label: "מדליה", icon: "medal", only: "game",
    note: "מספר מקום בעיגול: זהב, כסף ארד ל-1 עד 3, ואחר כך עיגול רגיל. משמש בפודיום וברשימת הדירוג.",
    use: "Medal",
    render: () => (<div style={row}><Medal place={1} /><Medal place={2} /><Medal place={3} /><Medal place={4} /></div>),
  },
  {
    id: "podium", order: 36, label: "פודיום", icon: "podium", only: "game",
    note: "מקומות 1 עד 3 על מדרגות: שני, ראשון, שלישי. מי שמדורג הוא 'מתחרה': בחידון שחקן עם אווטאר, ב-Quest קבוצה עם צבע. הגודל מתכווץ לפי המסך.",
    use: "Podium  ·  top3 = [{ id, name, score, avatar?, color? }]",
    render: () => (<div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)', alignItems: 'center' }}><Podium top3={DEMO_PLAYERS.slice(0, 3)} /><Podium top3={DEMO_TEAMS.slice(0, 3)} /></div>),
  },
  {
    id: "leaderboard", order: 37, label: "לוח תוצאות", icon: "ranking", only: "game",
    note: "כל המתחרים בשורות: מקום, פנים, שם (ושורת פירוט), פס לחלק מהמוביל, וניקוד, או כמה נתונים בסוף השורה (תוצאות השאלות אצל המנחה).",
    use: "Leaderboard  ·  rows, from, bar, unit",
    render: () => (<div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <Leaderboard rows={DEMO_PLAYERS} />
      <Leaderboard rows={DEMO_TEAMS.map((t, i) => ({ ...t, detail: `ענו על ${6 - i} מתוך 6`, stats: [{ value: 6 - i, label: 'נכונות' }, { value: `0:${42 + i * 7}`, label: 'זמן', icon: 'timer' }] }))} />
    </div>),
  },
  {
    id: "final-results", order: 38, label: "תוצאות סופיות", icon: "trophy", only: "game",
    note: "פודיום + לוח תוצאות. בחידון הרשימה מתחילה ממקום 4. ב-Quest (listFrom=1) היא מציגה את כולם עם פירוט ניקוד.",
    use: "FinalResults  ·  competitors (ממוינים), listFrom, max",
    render: () => (<div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)', alignItems: 'center' }}>
      <div style={{ color: 'var(--color-text-dim)', alignSelf: 'flex-start' }}>חידון: שחקנים</div>
      <FinalResults competitors={DEMO_PLAYERS} />
      <div style={{ color: 'var(--color-text-dim)', alignSelf: 'flex-start' }}>Quest: קבוצות, עם פירוט ניקוד</div>
      <FinalResults competitors={DEMO_TEAMS} listFrom={1} />
    </div>),
  },
];
