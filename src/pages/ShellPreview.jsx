// The shell at its real size, in its own window. Opened from the style guide's "מעטפת" tab.
// Route: /#/shell-preview?mode=creator|game&zones=0|1&w=340|390|800|1100|1400|full
// The width selector renders the shell at that exact pixel width, 1:1 (never scaled), centred, so each state can be judged at true size.
import { useSearchParams } from 'react-router-dom';
import { Toggle } from '../ui';
import ShellSample from './ShellSample.jsx';

const WIDTHS = [['340', '340'], ['390', '390'], ['800', '800'], ['1100', '1100'], ['1400', '1400'], ['full', 'מלא']];
const bar = { flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-2) var(--space-4)', borderBottom: '1px solid var(--color-border)', background: 'var(--color-bg-raised)', color: 'var(--color-text)' };

export default function ShellPreview() {
  const [q, setQ] = useSearchParams();
  const mode = q.get('mode') === 'game' ? 'game' : 'creator';
  const zones = q.get('zones') !== '0';
  const w = WIDTHS.some(([v]) => v === q.get('w')) ? q.get('w') : 'full';
  const set = (patch) => setQ({ mode, zones: zones ? '1' : '0', w, ...patch }, { replace: true });
  return (
    <div dir="rtl" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#05071A' }}>
      <div style={bar}>
        <Toggle label="רוחב (פיקסלים)" value={w} onChange={(v) => set({ w: v })} options={WIDTHS} />
        <Toggle label="עולם" value={mode} onChange={(v) => set({ mode: v })} options={[['creator', 'ניהול'], ['game', 'משחק']]} />
        <Toggle label="אזורים" value={zones ? '1' : '0'} onChange={(v) => set({ zones: v })} options={[['1', 'מוצגים'], ['0', 'מוסתרים']]} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'center', overflow: 'auto', padding: w === 'full' ? 0 : 'var(--space-4)' }}>
        <div style={{ width: w === 'full' ? '100%' : `${w}px`, flex: 'none', height: '100%', borderInline: w === 'full' ? 0 : '1px solid var(--color-border)', boxShadow: w === 'full' ? 'none' : 'var(--shadow-lg)' }}>
          <ShellSample mode={mode} zones={zones} />
        </div>
      </div>
    </div>
  );
}
