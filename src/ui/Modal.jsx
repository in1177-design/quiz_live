import { useEffect } from 'react';
import { IconButton } from './Button.jsx';

// The one dialog. Closes on Escape and on a click outside the panel.
// footer: buttons row. width: panel max width.
export function Modal({ open = true, title, onClose, footer, width = 520, children }) {
  useEffect(() => {
    if (!open || !onClose) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="ui-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="ui-modal__panel" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        {(title || onClose) && (
          <div className="ui-modal__head">
            <h2 className="ui-modal__title">{title}</h2>
            {onClose && <IconButton icon="close" label="סגירה" size="sm" onClick={onClose} />}
          </div>
        )}
        <div className="ui-modal__body">{children}</div>
        {footer && <div className="ui-modal__foot">{footer}</div>}
      </div>
    </div>
  );
}
