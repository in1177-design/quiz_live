// My games list: LiveBanner, RowList, ListRow.
import { Icon, Button, IconButton, Toggle, Switch, Input, TextArea, Card, Section, Badge, Modal, AnswerTile, Menu, MoveButtons, ChoiceList, Medal, Podium, Leaderboard, FinalResults, ListRow, RowList, LiveBanner } from '../../ui';
import { row, grid } from './shared.js';

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: "game-list", order: 70, label: "רשימת משחקים", icon: "grid", only: "admin",
    note: "שורת רשימה עם תמונת שער (או סמל כשאין), שם, שורת פרטים, תגיות סוג וסטטוס, ותפריט פעולות בקצה. לחיצה על השורה פותחת את העורך. רצועת אירוע פעיל מופיעה מעל הרשימה, ובה פעולה אחת.",
    use: "RowList, ListRow, LiveBanner",
    render: (system, s) => { const game = system === 'game'; return (
      <>
      <div style={{ display: 'grid', gap: 'var(--space-3)', maxWidth: 720 }}>
        <LiveBanner title="מסיבת בת מצווה של נועה" subtitle="אירוע פעיל · קוד 482915" action={<Button size="sm" icon="play">למסך המנחה</Button>} />
        <RowList>
          <ListRow icon="riddle" title="מסע בעיר העתיקה" subtitle="6 משימות · אירוע אחרון 12.12.26" trailing={<><Badge tone="accent">מסע</Badge><Badge>טיוטה</Badge></>} onClick={() => {}}
            menu={<Menu label="עוד פעולות" items={[{ label: 'עריכה', icon: 'edit' }, { label: 'הגדרות', icon: 'settings' }, { label: 'שכפול', icon: 'copy' }]} />} />
          <ListRow icon="question" title="טריוויה משפחתית" subtitle="12 שאלות · עוד לא הופעל" trailing={<><Badge tone="accent">טריוויה</Badge><Badge tone="success">מוכן</Badge></>} onClick={() => {}}
            menu={<Menu label="עוד פעולות" items={[{ label: 'עריכה', icon: 'edit' }, { label: 'הגדרות', icon: 'settings' }, { label: 'שכפול', icon: 'copy' }]} />} />
        </RowList>
      </div>
      </>
    ); },
  },
];
