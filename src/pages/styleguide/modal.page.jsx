// Modal window.
import { Icon, Button, IconButton, Toggle, Switch, Input, TextArea, Card, Section, Badge, Modal, AnswerTile, Menu, MoveButtons, ChoiceList, Medal, Podium, Leaderboard, FinalResults, ListRow, RowList, LiveBanner } from '../../ui';
import { row, grid } from './shared.js';

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: "modal", order: 100, label: "חלון", icon: "external",
    note: "",
    use: "Modal",
    render: (system, s) => { const game = system === 'game'; return (
      <>
    <Button variant="secondary" icon="external" onClick={() => s.setModal(system)}>פתיחת חלון לדוגמה</Button>
    <Modal open={s.modal === system} title="מחיקת משימה" onClose={() => s.setModal(null)}
      footer={<><Button variant="danger" icon="trash" onClick={() => s.setModal(null)}>מחיקה</Button><Button variant="ghost" onClick={() => s.setModal(null)}>ביטול</Button></>}>
      המשימה והתמונות שלה יימחקו. אי אפשר לבטל.
    </Modal>
      </>
    ); },
  },
];
