// Previews of a game while it is being built (the creator's eyes only; players never see these).
// One window for every game type, so a design change here shows up in all of them.
// Live reference: /#/style
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.jsx';
import { Button, IconButton } from './Button.jsx';
import { Toggle } from './Toggle.jsx';

export const PHONE_W = 390; // a real phone screen in CSS px (iPhone 14)
export const PHONE_H = 844;
const BEZEL = 10;

// A real phone screen (390×844), scaled down as a whole so it shows exactly what fits on a phone.
// width: a fixed outer width in px (side panels). Without it the phone fits the box it sits in.
export function PhoneFrame({ children, width }) {
  const box = useRef(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    if (width || !box.current) return undefined;
    const measure = () => {
      const r = box.current.getBoundingClientRect();
      setFit(Math.max(0.3, Math.min(1, r.width / (PHONE_W + 2 * BEZEL), r.height / (PHONE_H + 2 * BEZEL))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [width]);
  const scale = width ? width / (PHONE_W + 2 * BEZEL) : fit;
  const outerW = (PHONE_W + 2 * BEZEL) * scale;
  const outerH = (PHONE_H + 2 * BEZEL) * scale;
  const phone = (
    <div dir="ltr" style={{ width: outerW, height: outerH, flexShrink: 0 }}>
      <div style={{
        width: PHONE_W + 2 * BEZEL, height: PHONE_H + 2 * BEZEL, transform: `scale(${scale})`, transformOrigin: 'top left',
        borderRadius: 48, border: `${BEZEL}px solid var(--phone-bezel)`, background: 'var(--color-bg)',
        boxShadow: 'var(--shadow-lg)', overflowY: 'auto', scrollbarWidth: 'none', direction: 'rtl', textAlign: 'right',
      }}>
        {children}
      </div>
    </div>
  );
  if (width) return phone;
  return (
    <div ref={box} style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      {phone}
    </div>
  );
}

// The preview window: title and position on top, a "big screen / phone" switch, the game content
// in the middle, previous / next at the bottom. Arrow keys move, Esc closes.
// view: 'big' | 'phone' (omit onViewChange for a game with one view). position: e.g. "שאלה 2 מתוך 8".
// actions: extra buttons in the top bar. note: one line under the content.
// keys: false while something inside takes the keyboard (an edit form).
export function PreviewFrame({ title = 'תצוגה מקדימה', position, view = 'big', onViewChange, actions, note, onClose,
  onPrev, onNext, canPrev = true, canNext = true, keys = true, children }) {
  useEffect(() => {
    if (!keys) return undefined;
    function onKey(e) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return;
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft' && canNext) onNext?.();
      if (e.key === 'ArrowRight' && canPrev) onPrev?.();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, onClose, onNext, onPrev, canNext, canPrev]);

  const showNav = !!(onPrev || onNext);
  return createPortal(
    <div className="theme-game" dir="rtl" style={{
      position: 'fixed', inset: 0, zIndex: 1000, background: 'var(--color-bg)', color: 'var(--color-text)',
      display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-4)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', fontWeight: 'var(--fw-bold)', fontSize: 'var(--fs-lg)' }}>
          <Icon name={view === 'phone' ? 'phone' : 'eye'} color="var(--color-primary)" />
          {title}
        </span>
        {position && <span style={{ color: 'var(--color-text-dim)', fontSize: 'var(--fs-sm)' }}>{position}</span>}
        <span style={{ flex: 1 }} />
        {actions}
        {onViewChange && <Toggle value={view} onChange={onViewChange} options={[['big', 'מסך גדול'], ['phone', 'טלפון']]} />}
        <IconButton icon="close" label="סגירה" variant="secondary" onClick={onClose} />
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', overflowY: view === 'phone' ? 'hidden' : 'auto' }}>
        {children}
      </div>

      {note && <div style={{ textAlign: 'center', color: 'var(--color-text-dim)', fontSize: 'var(--fs-sm)' }}>{note}</div>}
      {showNav && (
        <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'center', alignItems: 'center' }}>
          <Button variant="secondary" icon="chevronRight" disabled={!canPrev} onClick={onPrev}>הקודם</Button>
          <Button iconEnd="chevronLeft" disabled={!canNext} onClick={onNext}>הבא</Button>
        </div>
      )}
    </div>,
    document.body,
  );
}
