// A pastel answer option (game screens). index 0-3 picks the colour; text is always dark.
export function AnswerTile({ index, children, selected, muted, className = '', ...props }) {
  const cls = ['ui-answer', `ui-answer--${(index % 4) + 1}`, muted && 'ui-answer--muted', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} aria-pressed={selected ? true : undefined} {...props}>
      {children}
    </button>
  );
}
