// Choice chips (ChipGroup): optional single or multiple choice from a short list.
import { ChipGroup, Input } from '../../ui';
import { useState } from 'react';

function Demo() {
  const [one, setOne] = useState('');
  const [many, setMany] = useState(['birthday']);
  return (
    <div style={{ display: 'grid', gap: 'var(--space-5)', maxWidth: 560 }}>
      <ChipGroup label="בחירה אחת" hint="לחיצה נוספת על הבחירה מבטלת אותה" value={one} onChange={setOne}
        options={[['committee', 'ועד הורים'], ['parent', 'אירוע לילד או לילדה'], ['hr', 'גיבוש צוות בעבודה'], ['guide', 'הדרכת טיולים'], ['other', 'אחר']]} />
      <ChipGroup label="כמה בחירות" multiple value={many} onChange={setMany}
        options={[['barBat', 'בר או בת מצווה'], ['birthday', 'יום הולדת'], ['team', 'גיבוש צוות'], ['trip', 'טיול'], ['other', 'משהו אחר']]} />
    </div>
  );
}

// A page is an object (or an array of them): { id, order, label, icon, only?, note, use, render(system, s) }.
export default [
  {
    id: 'chips', order: 45, label: 'בחירה בלחיצה', icon: 'check',
    note: 'לרשימה קצרה של אפשרויות (עד 6) בשדה שאינו חובה. בחירה אחת או כמה. הבחירה צהובה, ובאפשרות שנבחרה מופיע וי. אין מצב "חובה": משאירים ריק.',
    use: 'ChipGroup',
    render: () => <Demo />,
  },
];
