// The challenge editor: one form for every challenge in every game.
import { useState } from 'react';
import { Icon, Toggle, Badge } from '../../ui';
import { row } from './shared.js';
import { ChallengeEditor, ChallengeTypePicker, ChallengeActions } from '../../components/challenge/ChallengeEditor.jsx';
import { CHALLENGE_TYPES, GAME_CHALLENGE_SETUP } from '../../utils/challenge.js';

const SAMPLE = {
  choice: { text: 'באיזו שנה נוסד מכון ויצמן?', options: ['1934', '1949', '1965', '1977'], correctIndex: 0, questionKind: 'choice', explanation: 'הוא נוסד כמכון זיו ב-1934.' },
  riddle: { text: 'איפה גדלים עצים שלא צריכים אדמה?', instructions: 'פתרו את החידה ולכו למקום. כשאתם שם, לחצו:' },
  photo: { text: 'צלמו את כל הקבוצה ליד המזרקה', instructions: 'כולם חייבים להיות בתמונה' },
  slide: { imageSize: 'contained' },
};
const make = (type, game) => ({
  id: `demo-${type}`, type, text: '', imageURL: '', instructions: '', explanation: '', secondaryImageURL: '',
  options: ['', '', '', ''], correctIndex: 0, questionKind: 'choice',
  time: game === 'quiz' ? { mode: 'limit', seconds: 25 } : { mode: 'none' },
  tr: { text: '', options: ['', '', '', ''], explanation: '' },
  ...SAMPLE[type],
});

function ChallengeDemo() {
  const [game, setGame] = useState('quest');
  const [type, setType] = useState('choice');
  const [lang, setLang] = useState(false);
  const [c, setC] = useState(() => make('choice', 'quest'));
  const [open, setOpen] = useState(true);
  const types = GAME_CHALLENGE_SETUP[game].types;
  const pick = (g, t) => { setGame(g); setType(t); setC(make(t, g)); };
  const upload = async (blob) => URL.createObjectURL(blob);
  return (
    <div className="theme-admin" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={row}>
        <Toggle label="משחק" value={game} options={[['quiz', 'חידון'], ['quest', 'מסע']]} onChange={(g) => pick(g, GAME_CHALLENGE_SETUP[g].types.includes(type) ? type : GAME_CHALLENGE_SETUP[g].types[0])} />
        <Toggle label="סוג" value={type} options={types.map((t) => [t, CHALLENGE_TYPES[t].he])} onChange={(t) => pick(game, t)} />
        {game === 'quiz' && <Toggle label="שפה שנייה" value={lang} options={[[false, 'בלי'], [true, 'אנגלית']]} onChange={setLang} />}
      </div>
      <div style={{ maxWidth: 860, paddingInlineStart: 15 }}>
        <ChallengeEditor
          challenge={c} onChange={setC} upload={upload}
          setup={{ time: c.type === 'slide' ? null : GAME_CHALLENGE_SETUP[game].time, lang: game === 'quiz' && lang ? 'en' : null }}
          n={1} count={1} open={open} onToggle={() => setOpen((o) => !o)} foldable={game === 'quest'}
          onMove={() => {}} onDelete={() => {}} idPrefix="sg"
          actions={game === 'quiz' && <ChallengeActions onSave={() => {}} onCancel={() => {}} />}
        />
      </div>
    </div>
  );
}

export default [
  {
    id: 'challenge-editor', order: 85, label: 'עורך אתגר', icon: 'question', only: 'admin',
    note: 'טופס אחד לכל אתגר בכל משחק: חלק משותף (טקסט, תמונה ראשית, זמן, הסבר בסוף עם תמונה משנית, תרגום) וחלק לפי סוג. בחידון הזמן הוא מגבלה בשניות, במסע מדידה. שום דבר לא נשמר.',
    use: 'ChallengeEditor, ChallengeFields, ChallengeCard, ChallengeTypePicker (components/challenge); CHALLENGE_TYPES + מתאמים (utils/challenge.js)',
    render: () => (
      <>
        <ChallengeDemo />
        <div style={{ marginTop: 'var(--space-5)' }}>
          <div style={{ fontWeight: 'var(--fw-bold)', marginBottom: 'var(--space-2)' }}>סוגי האתגרים הקיימים</div>
          <div style={{ ...row, marginBottom: 'var(--space-3)' }}>
            {Object.entries(CHALLENGE_TYPES).map(([k, t]) => (
              <Badge key={k}><Icon name={t.icon} size={14} /> {t.he} · {t.en}</Badge>
            ))}
          </div>
          <div className="theme-admin" style={{ maxWidth: 720 }}>
            <ChallengeTypePicker types={Object.keys(CHALLENGE_TYPES)} onPick={() => {}} compact />
          </div>
        </div>
      </>
    ),
  },
];
