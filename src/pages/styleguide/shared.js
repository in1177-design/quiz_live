// Helpers shared by the style guide pages (StyleGuide.jsx and the *.page.jsx files next to it).
export const mono = { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 'var(--fs-xs)', color: 'var(--color-text-dim)', direction: 'ltr' };
export const grid = (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 'var(--space-3)' });
export const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)' };

// Sample competitors for the ranking components: quiz players (avatars) and quest teams (colours).
export const DEMO_PLAYERS = [['נועה', '🦊', 1840], ['איתי', '🐼', 1620], ['מאיה', '🦄', 1510], ['יונתן', '🐸', 1200], ['שירה', '🐙', 980], ['עומר', '🦁', 760]]
  .map(([name, emoji, score], i) => ({ id: `p${i}`, name, score, avatar: { type: 'emoji', value: emoji } }));
export const DEMO_TEAMS = [['הנשרים', 42, 'תשובות 24 · תמונות 12 · קולות 6'], ['הדולפינים', 35, 'תשובות 20 · תמונות 9 · קולות 6'], ['הנמרים', 28, 'תשובות 16 · תמונות 9 · קולות 3'], ['הינשופים', 19, 'תשובות 12 · תמונות 6 · קולות 1']]
  .map(([name, score, detail], i) => ({ id: `t${i}`, name, score, detail, color: `var(--answer-${i + 1})` }));
