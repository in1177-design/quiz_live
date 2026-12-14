import { QRCodeSVG } from 'qrcode.react';
import { Icon } from './Icon.jsx';
import { IconButton } from './Button.jsx';
import { zone } from './shellZones.js';

// Step progress for game mode. total + current (0-based index of the active step), or states: ['done'|'now'|'todo'].
export function SegmentedProgress({ total, current = 0, states, label }) {
  const list = states || Array.from({ length: total }, (_, i) => (i < current ? 'done' : i === current ? 'now' : 'todo'));
  return (
    <div className="sh-steps" {...zone('progress')} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={list.filter((s) => s === 'done').length}>
      {list.map((s, i) => <i key={i} className={s === 'done' ? 'done' : s === 'now' ? 'now' : ''} />)}
    </div>
  );
}

// A quiet inline note with an icon (e.g. the 30-day photo retention). tone: info | warning.
export function Notice({ icon = 'info', tone = 'info', children }) {
  return (
    <div className={`sh-notice sh-notice--${tone}`}>
      <Icon name={tone === 'warning' ? 'warn' : icon} size={18} />
      <span>{children}</span>
    </div>
  );
}

// An event running right now: pulsing dot, what it is, one button to get to it. Sits at the top of the list.
export function LiveBanner({ title, subtitle, action }) {
  return (
    <div className="sh-live" role="status">
      <span className="sh-live__dot" aria-hidden="true" />
      <div className="sh-live__text"><b>{title}</b>{subtitle && <span>{subtitle}</span>}</div>
      {action}
    </div>
  );
}

// QR on a white tile (a QR needs a light background to scan).
export function QRBlock({ value, size = 132, label = 'קוד QR להצטרפות' }) {
  return (
    <div className="sh-qr" style={{ width: size, height: size }} role="img" aria-label={label}>
      <QRCodeSVG value={value} size={size - 20} bgColor="#ffffff" fgColor="#0B0F2B" level="M" />
    </div>
  );
}

// A read-only value (link, code) with a copy button. The value is always left-to-right.
export function LinkField({ label, value, onCopy, copyLabel = 'העתקה' }) {
  const copy = () => { (onCopy || (() => navigator.clipboard?.writeText(value)))(value); };
  return (
    <div className="ui-field">
      {label && <span className="ui-field__label">{label}</span>}
      <div className="sh-linkbox">
        <span dir="ltr">{value}</span>
        <IconButton icon="copy" label={copyLabel} size="sm" onClick={copy} />
      </div>
    </div>
  );
}
