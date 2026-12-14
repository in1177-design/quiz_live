import { Icon } from './Icon.jsx';

// The one button. variant: primary | secondary | ghost | danger. size: md | sm.
// icon: an <Icon> name shown before the text (right side in RTL).
// iconEnd: an icon after the text (left side in RTL), e.g. iconEnd="chevronLeft" for "next". block: full width.
// as: render as another element (e.g. react-router <Link>) with the same look.
export function Button({ variant = 'primary', size = 'md', icon, iconEnd, block, as: As = 'button', className = '', children, ...props }) {
  const cls = ['ui-btn', `ui-btn--${variant}`, size === 'sm' && 'ui-btn--sm', block && 'ui-btn--block', className].filter(Boolean).join(' ');
  const iconSize = size === 'sm' ? 16 : 20;
  return (
    <As className={cls} {...(As === 'button' ? { type: 'button' } : {})} {...props}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={iconSize} />}
    </As>
  );
}

// Square icon-only button. label is required: it is the tooltip and the screen-reader name.
export function IconButton({ icon, label, variant = 'ghost', size = 'md', className = '', ...props }) {
  const cls = ['ui-btn', `ui-btn--${variant}`, 'ui-btn--icon', size === 'sm' && 'ui-btn--sm', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} aria-label={label} title={label} {...props}>
      <Icon name={icon} size={size === 'sm' ? 16 : 20} />
    </button>
  );
}
