import { useId } from 'react';

// Label + control + hint/error. Pass the control as children, or use <Input>/<TextArea>.
export function Field({ label, hint, error, children, style }) {
  return (
    <div className="ui-field" style={style}>
      {label && <span className="ui-field__label">{label}</span>}
      {children}
      {error ? <span className="ui-field__error">{error}</span> : hint && <span className="ui-field__hint">{hint}</span>}
    </div>
  );
}

export function Input({ label, hint, error, className = '', style, ...props }) {
  const id = useId();
  return (
    <div className="ui-field" style={style}>
      {label && <label className="ui-field__label" htmlFor={id}>{label}</label>}
      <input id={id} className={`ui-input ${className}`} aria-invalid={error ? true : undefined} {...props} />
      {error ? <span className="ui-field__error">{error}</span> : hint && <span className="ui-field__hint">{hint}</span>}
    </div>
  );
}

export function TextArea({ label, hint, error, className = '', style, ...props }) {
  const id = useId();
  return (
    <div className="ui-field" style={style}>
      {label && <label className="ui-field__label" htmlFor={id}>{label}</label>}
      <textarea id={id} className={`ui-input ${className}`} aria-invalid={error ? true : undefined} {...props} />
      {error ? <span className="ui-field__error">{error}</span> : hint && <span className="ui-field__hint">{hint}</span>}
    </div>
  );
}
