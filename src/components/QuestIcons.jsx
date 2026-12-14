// Quest-specific icon helpers. The icons themselves come from the one shared set in src/ui/Icon.jsx.
import { Icon, IconText } from '../ui/Icon.jsx';

export { Icon, IconText };

// A task's stages in order, right to left: [pin] חידה < [camera] משימת צילום < [?] שאלה
export function StageChain({ stages, labels, warnFor, size = 16 }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {stages.map((s, i) => (
        <span key={s.id || i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {i > 0 && <Icon name="chevronLeft" size={14} style={{ opacity: 0.6 }} />}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Icon name={s.type} size={size} color="var(--color-primary)" />
            {labels && <span>{labels[s.type]}</span>}
            {warnFor?.(s) && <Icon name="warn" size={size - 2} color="var(--color-warning)" title={warnFor(s)} />}
          </span>
        </span>
      ))}
    </span>
  );
}
