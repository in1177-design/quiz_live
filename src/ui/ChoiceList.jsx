import { Icon } from './Icon.jsx';

const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

// Admin: the answer options of a multiple-choice question, one marked correct.
// Each row: radio (marks it correct), letter in the answer's pastel colour, the text, and a
// "תשובה נכונה" tag on the correct one.
export function ChoiceList({ options, correctIndex, onChange, onCorrect, placeholder = (i) => `תשובה ${LETTERS[i]}` }) {
  return (
    <div className="ui-choices" role="radiogroup">
      {options.map((opt, i) => {
        const correct = i === correctIndex;
        return (
          <div key={i} className={`ui-choice${correct ? ' ui-choice--correct' : ''}`}>
            <button type="button" role="radio" aria-checked={correct} aria-label={`סימון ${LETTERS[i]} כתשובה הנכונה`} title="סימון כתשובה הנכונה" className="ui-choice__radio" onClick={() => onCorrect(i)} />
            <span className="ui-choice__letter" style={{ '--choice-color': `var(--answer-${(i % 4) + 1})` }}>{LETTERS[i]}</span>
            <input className="ui-choice__input" value={opt} placeholder={placeholder(i)} onChange={(e) => onChange(i, e.target.value)} />
            {correct && <span className="ui-choice__tag">תשובה נכונה <Icon name="check" size={16} /></span>}
          </div>
        );
      })}
    </div>
  );
}
