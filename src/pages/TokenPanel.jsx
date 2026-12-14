// Style-guide playground: edit design tokens live, per system (game / admin).
// Overrides are kept in this browser (localStorage) as { game: {...}, admin: {...}}, applied through
// one <style> element in <head> (rules for ":root, .theme-game" and ".theme-admin"), and can be
// downloaded as a full tokens.css (both sets' edits) to replace src/styles/tokens.css.
import { useEffect, useMemo, useRef, useState } from 'react';
import tokensRaw from '../styles/tokens.css?raw';
import { Button, Icon, Toggle } from '../ui';

const STORE = 'styleguide-token-overrides-v2';
const RAW = tokensRaw.replace(/\r\n/g, '\n');
const RULES = { shared: ':root {', game: ':root,\n.theme-game {', admin: '.theme-admin {' };

// Character range of a rule's body in tokens.css.
function blockRange(css, key) {
  const s = css.indexOf(RULES[key]);
  if (s < 0) return null;
  const start = s + RULES[key].length;
  return { start, end: css.indexOf('\n}', start) };
}
function parseBlock(css, key) {
  const b = blockRange(css, key);
  if (!b) return [];
  return [...css.slice(b.start, b.end).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => ({ name: `--${m[1]}`, value: m[2].trim() }));
}

const SLIDERS = [
  { prefix: '--fs-', title: 'גדלי טקסט', min: 10, max: 72 },
  { prefix: '--space-', title: 'ריווח (משותף)', min: 0, max: 64 },
  { prefix: '--radius-', title: 'רדיוסים', min: 0, max: 48, skip: ['--radius-pill'] },
];
const COLOR_TITLES = { '--color-': 'צבעים', '--answer-': 'תשובות', '--on-answer': 'תשובות', '--medal-': 'מדליות' };
const EMPTY = { game: {}, admin: {} };

function toCss(o) {
  const rule = (sel, obj) => (Object.keys(obj).length ? `${sel}{${Object.entries(obj).map(([k, v]) => `${k}:${v}`).join(';')}}` : '');
  return rule(':root, .theme-game', o.game) + rule('.theme-admin', o.admin);
}

export function exportTokens(o) {
  let css = RAW;
  const apply = (key, vals) => {
    for (const [n, v] of Object.entries(vals)) {
      const b = blockRange(css, key);
      if (!b) continue;
      const re = new RegExp(`(?<![\\w-])(${n}:\\s*)([^;]+)(;)`);
      const text = css.slice(b.start, b.end);
      if (re.test(text)) css = css.slice(0, b.start) + text.replace(re, `$1${v}$3`) + css.slice(b.end);
    }
  };
  for (const [n, v] of Object.entries(o.game)) { apply('shared', { [n]: v }); apply('game', { [n]: v }); }
  apply('admin', o.admin);
  return css;
}

function load() {
  try {
    const p = JSON.parse(localStorage.getItem(STORE));
    if (p && (p.game || p.admin)) return { game: p.game || {}, admin: p.admin || {} };
  } catch { /* ignore */ }
  return EMPTY;
}

export function useTokenOverrides() {
  const [o, setO] = useState(load);
  const el = useRef(null);
  const latest = useRef(o);
  latest.current = o;
  const ensure = () => {
    if (!el.current) { el.current = document.createElement('style'); el.current.dataset.tokenOverrides = ''; }
    if (!el.current.isConnected) document.head.appendChild(el.current);
    const css = toCss(latest.current);
    if (el.current.textContent !== css) el.current.textContent = css;
  };
  ensure(); // during render, so children read the new values in the same commit
  useEffect(() => { ensure(); localStorage.setItem(STORE, JSON.stringify(o)); });
  useEffect(() => () => el.current?.remove(), []);
  return [o, setO];
}

const label = { fontSize: 'var(--fs-xs)', color: 'var(--color-text-dim)', fontFamily: 'ui-monospace, Consolas, monospace', direction: 'ltr' };
const h3 = { margin: 'var(--space-5) 0 var(--space-2)', fontSize: 'var(--fs-sm)', fontWeight: 'var(--fw-black)' };

export default function TokenPanel({ overrides, setOverrides, view }) {
  const [pick, setPick] = useState('game');
  const edit = view === 'all' ? pick : view;
  const sharedNames = useMemo(() => new Set(parseBlock(RAW, 'shared').map((t) => t.name)), []);
  const base = useMemo(() => {
    const shared = parseBlock(RAW, 'shared').filter((t) => t.name.startsWith('--space-') || t.name === '--icon-stroke');
    return [...parseBlock(RAW, edit), ...shared];
  }, [edit]);

  const set = (name, value) => setOverrides((o) => (sharedNames.has(name)
    ? { game: { ...o.game, [name]: value }, admin: { ...o.admin, [name]: value } }
    : { ...o, [edit]: { ...o[edit], [name]: value } }));
  const unset = (name) => setOverrides((o) => {
    const drop = (obj) => { const { [name]: _, ...rest } = obj; return rest; };
    return sharedNames.has(name) ? { game: drop(o.game), admin: drop(o.admin) } : { ...o, [edit]: drop(o[edit]) };
  });
  const cur = (name) => (sharedNames.has(name) ? overrides.game : overrides[edit]);
  const val = (t) => cur(t.name)[t.name] ?? t.value;
  const isChanged = (t) => cur(t.name)[t.name] != null;
  const changed = Object.keys(overrides.game).length + Object.keys(overrides.admin).filter((k) => !sharedNames.has(k)).length;

  const colorGroups = {};
  base.filter((t) => t.value.startsWith('#')).forEach((t) => {
    const key = Object.keys(COLOR_TITLES).find((p) => t.name.startsWith(p));
    (colorGroups[COLOR_TITLES[key] || 'אחר'] ||= []).push(t);
  });

  function download() {
    const blob = new Blob([exportTokens(overrides)], { type: 'text/css' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tokens.css';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <aside className="theme-admin" style={{ position: 'sticky', top: 'var(--space-4)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', background: 'var(--color-bg-raised)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-4)' }}>
      <div style={{ fontSize: 'var(--fs-lg)', fontWeight: 'var(--fw-black)' }}>עריכה חיה</div>
      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--color-text-dim)', marginTop: 4 }}>
        משפיע רק על העמוד הזה ונשמר בדפדפן. כדי להחיל על האפליקציה: מורידים את tokens.css ומחליפים ב-src/styles.
      </div>
      {view === 'all' && (
        <div style={{ marginTop: 'var(--space-3)' }}>
          <Toggle label="עורכים" value={pick} onChange={setPick} options={[['game', 'משחק'], ['admin', 'ניהול']]} />
        </div>
      )}
      <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)', flexWrap: 'wrap' }}>
        <Button size="sm" icon="download" onClick={download} disabled={!changed}>הורדת tokens.css</Button>
        <Button size="sm" variant="ghost" icon="undo" onClick={() => setOverrides(EMPTY)} disabled={!changed}>איפוס</Button>
      </div>
      {changed > 0 && (
        <div style={{ marginTop: 'var(--space-2)', fontSize: 'var(--fs-xs)', color: 'var(--color-primary)' }}>{changed} שינויים</div>
      )}

      {Object.entries(colorGroups).map(([g, list]) => (
        <div key={g}>
          <div style={h3}>{g}</div>
          {list.map((t) => {
            const v = val(t);
            return (
              <div key={t.name} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: '3px 0' }}>
                <input type="color" value={v.length === 7 ? v : '#000000'} onChange={(e) => set(t.name, e.target.value.toUpperCase())}
                  style={{ width: 30, height: 26, padding: 0, border: '1px solid var(--color-border)', borderRadius: 6, background: 'none', cursor: 'pointer', flexShrink: 0 }} />
                <span style={{ ...label, flex: 1, color: isChanged(t) ? 'var(--color-primary)' : label.color }}>{t.name.replace('--', '')}</span>
                <span style={label}>{v}</span>
                {isChanged(t) && <button type="button" title="החזרה" onClick={() => unset(t.name)} style={{ background: 'none', border: 'none', color: 'var(--color-text-dim)', cursor: 'pointer', padding: 0, display: 'inline-flex' }}><Icon name="undo" size={14} /></button>}
              </div>
            );
          })}
        </div>
      ))}

      {SLIDERS.map(({ prefix, title, min, max, skip = [] }) => (
        <div key={prefix}>
          <div style={h3}>{title}</div>
          {base.filter((t) => t.name.startsWith(prefix) && !skip.includes(t.name)).map((t) => {
            const n = parseFloat(val(t));
            return (
              <label key={t.name} style={{ display: 'grid', gridTemplateColumns: '84px 1fr 40px', alignItems: 'center', gap: 'var(--space-2)', padding: '2px 0' }}>
                <span style={{ ...label, color: isChanged(t) ? 'var(--color-primary)' : label.color }}>{t.name.replace(prefix, '')}</span>
                <input type="range" min={min} max={max} value={n} onChange={(e) => set(t.name, `${e.target.value}px`)} style={{ accentColor: 'var(--color-primary)' }} />
                <span style={label}>{n}px</span>
              </label>
            );
          })}
        </div>
      ))}

      <div style={h3}>אייקונים (משותף)</div>
      {base.filter((t) => t.name === '--icon-stroke').map((t) => (
        <label key={t.name} style={{ display: 'grid', gridTemplateColumns: '84px 1fr 40px', alignItems: 'center', gap: 'var(--space-2)' }}>
          <span style={label}>עובי קו</span>
          <input type="range" min={1} max={3} step={0.25} value={parseFloat(val(t))} onChange={(e) => set(t.name, e.target.value)} style={{ accentColor: 'var(--color-primary)' }} />
          <span style={label}>{val(t)}</span>
        </label>
      ))}
    </aside>
  );
}
