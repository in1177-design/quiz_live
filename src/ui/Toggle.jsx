// Segmented choice: options = [[value, text], ...]. Same API as the editor's old Toggle.
export function Toggle({ label, value, options, onChange }) {
  return (
    <div className="ui-toggle">
      {label && <span className="ui-toggle__label">{label}</span>}
      <div className="ui-toggle__group" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" className="ui-toggle__opt" aria-pressed={value === v} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

// On/off switch.
export function Switch({ label, checked, onChange, disabled }) {
  return (
    <label className="ui-switch" style={disabled ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="ui-switch__track"><span className="ui-switch__thumb" /></span>
      {label && <span>{label}</span>}
    </label>
  );
}
