import { useEffect, useRef, useState } from 'react';
import { IconButton } from './Button.jsx';
import { Icon } from './Icon.jsx';

// The "..." dropdown. items, in order:
//   { label, icon, onClick, danger }            an action
//   { label, checked, onClick }                 an on/off option (checkbox on the end side)
//   { label, selected, onClick }                one choice of a group (highlighted when selected)
//   { heading: 'text' }                         a small group title
//   { separator: true }                         a line
// align: 'end' (default: opens toward the inline end) | 'start'.
export function Menu({ label = 'עוד פעולות', icon = 'dots', items, align = 'end', size = 'sm' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pick = (item) => { setOpen(false); item.onClick?.(); };
  return (
    <div className="ui-menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      <IconButton icon={icon} label={label} variant="secondary" size={size} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)} />
      {open && (
        <div className={`ui-menu__panel${align === 'start' ? ' ui-menu__panel--start' : ''}`} role="menu">
          {items.filter(Boolean).map((it, i) => {
            if (it.separator) return <div key={i} className="ui-menu__sep" role="separator" />;
            if (it.heading) return <div key={i} className="ui-menu__label">{it.heading}</div>;
            if (it.checked !== undefined) {
              return (
                <button key={i} type="button" role="menuitemcheckbox" aria-checked={!!it.checked} className="ui-menu__item" onClick={() => pick(it)}>
                  {it.icon && <Icon name={it.icon} size={16} />}
                  {it.label}
                  <span className={`ui-check ui-menu__mark${it.checked ? ' ui-check--on' : ''}`}>{it.checked && <Icon name="check" size={14} />}</span>
                </button>
              );
            }
            if (it.selected !== undefined) {
              return (
                <button key={i} type="button" role="menuitemradio" aria-checked={!!it.selected} className={`ui-menu__item${it.selected ? ' ui-menu__item--selected' : ''}`} onClick={() => pick(it)}>
                  {it.label}
                  {it.selected && <span className="ui-check ui-check--on ui-menu__mark"><Icon name="check" size={14} /></span>}
                </button>
              );
            }
            return (
              <button key={i} type="button" role="menuitem" className={`ui-menu__item${it.danger ? ' ui-menu__item--danger' : ''}`} disabled={it.disabled} onClick={() => pick(it)}>
                {it.icon && <Icon name={it.icon} size={16} />}
                {it.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
