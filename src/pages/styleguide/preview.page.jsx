// The preview window used while building a game (quiz and quest): PreviewFrame + PhoneFrame.
import { useState } from 'react';
import { Button, IconButton, AnswerTile, PreviewFrame, PhoneFrame } from '../../ui';

const QUESTIONS = ['איזה כוכב לכת הכי קרוב לשמש?', 'כמה רגליים יש לעכביש?', 'מה הבירה של יפן?'];
const OPTIONS = [['מאדים', 'כוכב חמה', 'נוגה', 'צדק'], ['6', '8', '10', '12'], ['קיוטו', 'אוסקה', 'טוקיו', 'סאפורו']];

function Screen({ i, big }) {
  return (
    <div style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', width: '100%', maxWidth: big ? 900 : undefined }}>
      <div style={{ fontSize: big ? 'var(--fs-display)' : 'var(--fs-2xl)', fontWeight: 'var(--fw-black)', textAlign: 'center', lineHeight: 'var(--lh-tight)' }}>{QUESTIONS[i]}</div>
      <div style={{ display: 'grid', gridTemplateColumns: big ? '1fr 1fr' : '1fr', gap: 'var(--space-3)' }}>
        {OPTIONS[i].map((t, k) => <AnswerTile key={t} index={k}>{t}</AnswerTile>)}
      </div>
    </div>
  );
}

function Demo() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('big');
  const [i, setI] = useState(0);
  return (
    <>
      <Button variant="secondary" icon="eye" onClick={() => setOpen(true)}>פתיחת תצוגה מקדימה לדוגמה</Button>
      {open && (
        <PreviewFrame
          position={`שאלה ${i + 1} מתוך ${QUESTIONS.length}`} view={view} onViewChange={setView} onClose={() => setOpen(false)}
          onPrev={() => setI((x) => x - 1)} onNext={() => setI((x) => x + 1)} canPrev={i > 0} canNext={i < QUESTIONS.length - 1}
          actions={view === 'big' && <IconButton icon="eye" label="הצגת מסך התשובה" variant="secondary" />}
          note="שורת הסבר אחת מתחת לתוכן."
        >
          {view === 'phone' ? <PhoneFrame><Screen i={i} /></PhoneFrame> : <Screen i={i} big />}
        </PreviewFrame>
      )}
    </>
  );
}

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: 'preview', order: 95, label: 'תצוגה מקדימה', icon: 'eye',
    note: 'החלון שהיוצרת פותחת מהעורך כדי לראות את המשחק לפני הפעלה. אחד לחידון ול-Quest: כותרת ומיקום, מתג "מסך גדול / טלפון", פעולות נוספות בסרגל העליון, הקודם / הבא למטה. חצים במקלדת מנווטים, Esc סוגר. PhoneFrame הוא מסך טלפון אמיתי (390×844) שמוקטן כדי להיכנס למקום, ומשמש גם בתצוגה החיה בעורך המשימות.',
    use: 'PreviewFrame, PhoneFrame',
    render: () => <Demo />,
  },
];
