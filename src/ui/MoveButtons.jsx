import { IconButton } from './Button.jsx';

// Move up / move down, as one small box (task and stage order). Disabled at the ends.
export function MoveButtons({ onUp, onDown, upDisabled, downDisabled, upLabel = 'הזזה למעלה', downLabel = 'הזזה למטה' }) {
  return (
    <div className="ui-move" onClick={(e) => e.stopPropagation()}>
      <IconButton icon="chevronUp" label={upLabel} size="sm" disabled={upDisabled} onClick={onUp} />
      <IconButton icon="chevronDown" label={downLabel} size="sm" disabled={downDisabled} onClick={onDown} />
    </div>
  );
}
