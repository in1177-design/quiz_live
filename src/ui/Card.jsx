// A surface. Rule: never put a Card inside a Card; split a card with <Section> instead.
export function Card({ as: As = 'div', className = '', children, ...props }) {
  return <As className={`ui-card ${className}`} {...props}>{children}</As>;
}

export function Section({ title, children, style }) {
  return (
    <div className="ui-section" style={style}>
      {title && <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 'var(--fw-bold)', color: 'var(--color-text-dim)', marginBottom: 'var(--space-3)' }}>{title}</div>}
      {children}
    </div>
  );
}

// Small label chip. tone: neutral | primary | accent | success | warning | danger.
export function Badge({ tone = 'neutral', children }) {
  return <span className={`ui-badge${tone === 'neutral' ? '' : ` ui-badge--${tone}`}`}>{children}</span>;
}
