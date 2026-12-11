// Icons for the quest screens (editor, host, gallery, participant). Inline stroke SVGs in one
// style, coloured by `color` (default: the text colour). No emoji as icons anywhere in quest UI.

const PATHS = {
  // Stage types
  riddle: <><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  photo: <><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></>,
  question: <><circle cx="12" cy="12" r="10" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7" /><path d="M12 17h.01" strokeWidth="3" /></>,
  // Arrows (RTL: "next" points left)
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  // States
  warn: <><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4" /><path d="M12 17h.01" strokeWidth="3" /></>,
  check: <path d="M5 12.5 10 17.5 19 7" />,
  checkCircle: <><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5l4 4" /></>,
  xCircle: <><circle cx="12" cy="12" r="10" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  timer: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4l2.5 2M10 2.5h4M12 2.5V6" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  // Actions
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h8" /></>,
  save: <><path d="M5 3h11l3 3v15H5Z" /><path d="M8 3v6h7V3M8 21v-7h8v7" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  image: <><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M4 18l6-5 4 3 3-3 4 4" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" /><path d="M4 3v5h5" /><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" /><path d="M20 21v-5h-5" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" /></>,
  note: <><path d="M5 3h10l4 4v14H5Z" /><path d="M9 12h6M9 16h4" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  play: <path d="M8 5v14l11-7Z" />,
  pause: <path d="M9 5v14M15 5v14" />,
  download: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18" /><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.4-1" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0Z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v4M8 21h8M9 17h6" /></>,
  ballot: <><path d="M4 11h16v9H4Z" /><path d="M8 11V4h8v7" /><path d="M10 7.5l1.5 1.5L14 6.5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></>,
  presenter: <><rect x="3" y="3" width="18" height="12" rx="2" /><path d="M12 15v6M8 21h8" /></>,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />,
  // Votes
  funny: <><circle cx="12" cy="12" r="10" /><path d="M7.5 13.5a4.5 4.5 0 0 0 9 0Z" /><path d="M8 9.5h.01M16 9.5h.01" strokeWidth="3" /></>,
  best: <path d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9Z" />,
};

export function Icon({ name, size = 18, color = 'currentColor', strokeWidth = 2, fill = 'none', style, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} aria-label={title}
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: '-0.15em', ...style }}>
      {title && <title>{title}</title>}
      {PATHS[name] || null}
    </svg>
  );
}

// Text with an icon in front of it, lined up (for buttons and chips).
export function IconText({ name, children, size = 18, color, gap = 6, style }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap, ...style }}>
      <Icon name={name} size={size} color={color} />
      {children}
    </span>
  );
}

// A task's stages in order, right to left: [pin] חידה < [camera] משימת צילום < [?] שאלה
export function StageChain({ stages, labels, warnFor, size = 16 }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {stages.map((s, i) => (
        <span key={s.id || i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {i > 0 && <Icon name="chevronLeft" size={14} style={{ opacity: 0.6 }} />}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Icon name={s.type} size={size} color="#FFD84D" />
            {labels && <span>{labels[s.type]}</span>}
            {warnFor?.(s) && <Icon name="warn" size={size - 2} color="#fbbf24" title={warnFor(s)} />}
          </span>
        </span>
      ))}
    </span>
  );
}

// Place medal (1-3): a coloured disc with the number.
export const MEDAL = ['#F5C542', '#C9D1DE', '#D9925B'];
export function Medal({ place, size = 28 }) {
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', background: MEDAL[place - 1] || 'rgba(255,255,255,0.15)', color: '#0B0F2B', fontWeight: 800, fontSize: size * 0.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {place}
    </span>
  );
}
