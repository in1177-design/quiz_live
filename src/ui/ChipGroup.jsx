import { Icon } from './Icon.jsx';

// Choice chips for a short list of options. options = [[value, text], ...].
// Single choice (default): value is one value or '', clicking the chosen chip again clears it.
// multiple: value is an array of values. Always optional; there is no "required" state.
export function ChipGroup({ label, hint, options, value, onChange, multiple = false }) {
  const chosen = (v) => (multiple ? (value || []).includes(v) : value === v);
  const pick = (v) => {
    if (multiple) onChange(chosen(v) ? value.filter((x) => x !== v) : [...(value || []), v]);
    else onChange(chosen(v) ? '' : v);
  };
  return (
    <div className="ui-field" role="group" aria-label={label}>
      {label && <span className="ui-field__label">{label}</span>}
      <div className="ui-chips">
        {options.map(([v, text]) => (
          <button key={v} type="button" className="ui-chip" aria-pressed={chosen(v)} onClick={() => pick(v)}>
            {chosen(v) && <Icon name="check" size={16} />}
            {text}
          </button>
        ))}
      </div>
      {hint && <span className="ui-field__hint">{hint}</span>}
    </div>
  );
}
