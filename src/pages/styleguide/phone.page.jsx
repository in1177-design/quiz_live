// The participant phone screen, built only from shared components.
import { Icon, Button, IconButton, Toggle, Switch, Input, TextArea, Card, Section, Badge, Modal, AnswerTile, Menu, MoveButtons, ChoiceList, Medal, Podium, Leaderboard, FinalResults, ListRow, RowList, LiveBanner } from '../../ui';
import { row, grid } from './shared.js';

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: "phone", order: 50, label: "בטלפון", icon: "phone", only: "game",
    note: "מסך משימה לדוגמה, בגודל טלפון, מורכב רק מהרכיבים המשותפים.",
    use: "מסך משימה מורכב מהרכיבים המשותפים",
    render: (system, s) => { const game = system === 'game'; return (
      <>
      <div style={{ width: 360, maxWidth: '100%', height: 700, borderRadius: 44, border: '10px solid #111', background: 'var(--color-bg)', overflow: 'hidden', boxShadow: 'var(--shadow-lg)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: 'var(--space-5) var(--space-5) var(--space-3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Badge tone="primary"><Icon name="users" size={12} /> הנשרים</Badge>
          <span style={{ color: 'var(--color-text-dim)', fontSize: 'var(--fs-sm)' }}>משימה 3 מתוך 8</span>
        </div>
        <div style={{ height: 6, margin: '0 var(--space-5)', borderRadius: 'var(--radius-pill)', background: 'var(--color-track)' }}>
          <div style={{ width: '37%', height: '100%', borderRadius: 'inherit', background: 'var(--color-primary)' }} />
        </div>
        <div style={{ padding: 'var(--space-5)', flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-primary)', fontWeight: 'var(--fw-bold)' }}><Icon name="question" /> שאלה</div>
          <div style={{ fontSize: 'var(--fs-2xl)', fontWeight: 'var(--fw-black)', lineHeight: 'var(--lh-tight)' }}>איזה כוכב לכת הכי קרוב לשמש?</div>
          {['מאדים', 'כוכב חמה', 'נוגה', 'צדק'].map((t, i) => (
            <AnswerTile key={t} index={i} selected={s.picked === i} onClick={() => s.setPicked(i)}>{t}</AnswerTile>
          ))}
        </div>
        <div style={{ padding: 'var(--space-5)' }}><Button block iconEnd="chevronLeft" disabled={s.picked === null}>שליחה</Button></div>
      </div>
      </>
    ); },
  },
];
