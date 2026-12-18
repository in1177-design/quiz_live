// Editor components (admin): menu and move tools, answer list, the task card.
import { Icon, Button, IconButton, Toggle, Switch, Input, TextArea, Card, Section, Badge, Modal, AnswerTile, Menu, MoveButtons, ChoiceList, Medal, Podium, Leaderboard, FinalResults, ListRow, RowList, LiveBanner } from '../../ui';
import { row, grid } from './shared.js';
import { TaskCardDemo } from '../../pages/QuestEditor.jsx';

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: "editor-tools", order: 60, label: "כלים לעורך", icon: "settings", only: "admin",
    note: "תפריט שלוש הנקודות, חיצי הזזה, ותגיות. כל שורה בתפריט: פעולה, אפשרות מסומנת, או בחירה אחת מקבוצה.",
    use: "Menu, MoveButtons, Badge",
    render: (system, s) => { const game = system === 'game'; return (
      <>
      <div style={row}>
        <MoveButtons onUp={() => {}} onDown={() => {}} downDisabled />
        <Menu label="פעולות למשימה" align="start" items={[
          { label: 'תצוגה למשתתף', icon: 'phone' },
          { separator: true },
          { heading: 'מיקום בסדר המשימות' },
          { label: 'חופשי', selected: true }, { label: 'ראשונה', selected: false }, { label: 'אחרונה', selected: false },
          { separator: true },
          { label: 'מדידת זמן', icon: 'timer', checked: s.sw, onClick: () => s.setSw(!s.sw) },
          { label: 'מחיקת המשימה', icon: 'trash', danger: true },
        ]} />
        <Badge tone="accent">חופשי</Badge>
        <Badge><Icon name="timer" size={12} /> מדידת זמן</Badge>
        <Badge tone="warning"><Icon name="warn" size={12} /> חסרים נתונים באתגר 2</Badge>
      </div>
      </>
    ); },
  },
  {
    id: "choice-list", order: 80, label: "תשובות בעורך", icon: "check", only: "admin",
    note: "עיגול מסמן את התשובה הנכונה (ירוק). האותיות בצבעי הפסטל של התשובות במשחק.",
    use: "ChoiceList",
    render: (system, s) => { const game = system === 'game'; return (
      <>
      <div style={{ maxWidth: 560 }}>
        <ChoiceList options={s.opts} correctIndex={s.correct} onChange={(i, v) => s.setOpts(s.opts.map((o, j) => (j === i ? v : o)))} onCorrect={s.setCorrect} />
      </div>
      </>
    ); },
  },
  {
    id: "task-editor", order: 90, label: "עורך משימה", icon: "edit", only: "admin",
    note: "הרכיב האמיתי מעורך המשימות, עם משימה לדוגמה. לחיצה על אתגר פותחת וסוגרת אותו. שום דבר לא נשמר.",
    use: "TaskCardDemo (QuestEditor.jsx)",
    render: (system, s) => { const game = system === 'game'; return (
      <>
      <TaskCardDemo />
      </>
    ); },
  },
];
