import { createContext, useContext } from 'react';
import { Icon } from './Icon.jsx';
import { zone } from './shellZones.js';

// The fixed frame of the app. Two modes, one set of parts:
//   mode="creator"  calm, dense, admin tokens. Side nav on a wide frame, bottom tabs on a narrow one.
//   mode="game"     big and bold, game tokens. No navigation.
// The wide/narrow switch is a container query on the frame itself (720px), so the same code
// works in a phone-sized preview and in a real window. Only the content area scrolls.
// Live demo: /#/shell
// Product version from package.json (vite.config.js defines __APP_VERSION__).
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
const ShellContext = createContext({ mode: 'creator' });
const useShell = () => useContext(ShellContext);

// Placeholder mark. The name and logo are replaced once decided (one place: this component).
export function BrandMark({ name = 'Class Quest', compact }) {
  return (
    <div className="sh-brand" {...zone('logo')}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="var(--color-primary)" />
        <path d="M9 21l5-10 4 7 2-3 3 6z" fill="var(--color-on-primary)" />
        <circle cx="21" cy="10" r="2.4" fill="var(--color-on-primary)" />
      </svg>
      {!compact && <span>{name}</span>}
    </div>
  );
}

// nav: { items: [{ id, label, icon, badge? }], current, onSelect(id), footer?: items[] (e.g. user admin) }
// title/tools: creator top bar. actions: the ActionBar content (first child = the primary button).
// zones: show the zone names overlay (style guide). progress: a <SegmentedProgress> for game mode. width: 'narrow' (560) | 'wide' (880) for game content.
export function AppShell({ mode = 'creator', nav, title, crumbs, tools, brand, start, end, progress, actions, width = 'narrow', zones, children }) {
  const game = mode === 'game';
  return (
    <ShellContext.Provider value={{ mode }}>
      <div className={`sh-frame${zones ? ' sh-map' : ''}`}><div className={`sh ${game ? "theme-game sh--game" : "theme-admin sh--creator"}`}>
        {!game && nav && <SideNav {...nav} brand={brand} />}
        <div className="sh-main">
          <TopBar title={title} crumbs={crumbs} tools={tools} brand={brand} start={start} end={end} />
          {!game && nav?.sub && <SubTabs {...nav} items={[...(nav.items || []), ...(nav.footer || [])]} />}
          {game && progress}
          <ContentArea game={game} width={width}>{children}</ContentArea>
          {actions && <ActionBar width={width}>{actions}</ActionBar>}
          {!game && nav && <BottomTabs {...nav} />}
        </div>
      </div></div>
    </ShellContext.Provider>
  );
}

// Creator: brand (narrow only) + screen title (wide only) + tools at the end.
// Game: start slot, centred title, end slot. The start slot holds the back/exit arrow.
// Zone 8. The only scrolling part. Rules: centred, max width 960 (creator) / 560 or 880 (game), no card inside a card.
export function ContentArea({ game, width = 'narrow', children }) {
  return (
    <div className="sh-scroll" {...zone('content')}>
      <div className={`sh-content${game ? ` sh-content--${width}` : width === 'full' ? ' sh-content--full' : ''}`}>{children}</div>
    </div>
  );
}

// The grid inside the content area. Columns by width: 4 (under 720), 8 (720-959), 12 (960+); gutter and margin in tokens.
// Use Col for every child. Spans: sm (of 4), md (of 8), lg (of 12). No span = full row. See /#/style, tab "מעטפת".
export function Grid({ children, ruler }) {
  return <div className={`sh-grid${ruler ? ' sh-grid--ruler' : ''}`}>{children}</div>;
}
export function Col({ sm, md, lg, as: As = 'div', className = '', children, ...rest }) {
  const style = { '--sm': sm, '--md': md ?? sm, '--lg': lg ?? md ?? sm, ...(rest.style || null) };
  return <As className={`sh-col ${className}`} {...rest} style={style}>{children}</As>;
}

export function TopBar({ title, crumbs, tools, brand, start, end }) {
  const { mode } = useShell();
  if (mode === 'game') {
    return (
      <header className="sh-top sh-top--game" {...zone('top')}>
        <div className="sh-top__side">{start}</div>
        <div className="sh-top__mid">{title}</div>
        <div className="sh-top__side sh-top__side--end">{end}</div>
      </header>
    );
  }
  return (
    <header className="sh-top" {...zone('top')}>
      <div className="sh-top__brand">{brand || <BrandMark />}</div>
      {crumbs?.length > 1 ? <Breadcrumbs items={crumbs} /> : <span className="sh-top__title">{title}</span>}
      <div className="sh-top__tools" {...zone('tools')}>{tools}</div>
    </header>
  );
}

// Wide frames only (same slot as the plain title). items: strings or { label, onClick }; the last is the current place.
export function Breadcrumbs({ items = [] }) {
  return (
    <nav className="sh-top__title sh-crumbs" aria-label="מיקום" {...zone('crumbs')}>
      {items.map((c, i) => {
        const last = i === items.length - 1;
        const it = typeof c === 'string' ? { label: c } : c;
        return (
          <span key={i} className="sh-crumbs__item">
            {last ? <b aria-current="page">{it.label}</b> : (it.onClick ? <button type="button" onClick={it.onClick}>{it.label}</button> : <span>{it.label}</span>)}
            {!last && <Icon name="chevronLeft" size={14} />}
          </span>
        );
      })}
    </nav>
  );
}

function NavButton({ item, current, onSelect }) {
  const on = item.id === current;
  return (
    <button type="button" className="sh-nav__btn" title={item.label} aria-label={item.label} aria-current={on ? 'page' : undefined} onClick={() => onSelect?.(item.id)}>
      <Icon name={item.icon} size={20} />
      <span>{item.label}</span>
      {item.badge && <span className="sh-nav__badge">{item.badge}</span>}
    </button>
  );
}

// A nav item plus, when it is the current one and has `children`, its second level (nav.sub).
function NavGroup({ item, current, onSelect, sub, subCurrent, onSubSelect }) {
  return (
    <div className="sh-nav__group">
      <NavButton item={item} current={current} onSelect={onSelect} />
      {sub && item.children && item.id === current && (
        <div className="sh-subnav" role="group" aria-label={item.label} {...zone('sub')}>
          {item.children.map((c) => (
            <button key={c.id} type="button" className={`sh-subnav__btn${c.depth ? ' sh-subnav__btn--nested' : ''}`} aria-current={c.id === subCurrent ? 'page' : c.open ? 'true' : undefined} onClick={() => onSubSelect?.(c.id)}>
              <span className="sh-subnav__label">{c.icon && <Icon name={c.icon} size={16} />}{c.label}</span>
              {c.count != null && <span className="sh-subnav__count">{c.count}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Wide frames only (hidden below 720px). Items on top, optional footer items pinned to the bottom.
export function SideNav({ items = [], footer = [], current, onSelect, brand, sub, subCurrent, onSubSelect }) {
  return (
    <aside className="sh-side" aria-label="ניווט ראשי" {...zone('side')}>
      <div className="sh-side__brand">{brand || <BrandMark />}</div>
      <nav className="sh-side__list">
        {items.map((it) => <NavGroup key={it.id} item={it} current={current} onSelect={onSelect} sub={sub} subCurrent={subCurrent} onSubSelect={onSubSelect} />)}
      </nav>
      {footer.length > 0 && (
        <nav className="sh-side__foot" {...zone('users')}>
          {footer.map((it) => <NavGroup key={it.id} item={it} current={current} onSelect={onSelect} sub={sub} subCurrent={subCurrent} onSubSelect={onSubSelect} />)}
        </nav>
      )}
      <div className="sh-side__ver">גרסה {APP_VERSION}</div>
    </aside>
  );
}

// Narrow frames only (hidden from 720px). Same destinations as the SideNav; footer items are not shown.
export function BottomTabs({ items = [], current, onSelect }) {
  return (
    <nav className="sh-tabs" aria-label="ניווט ראשי" {...zone('bottom')}>
      {items.map((it) => (
        <button key={it.id} type="button" className="sh-tabs__btn" aria-current={it.id === current ? 'page' : undefined} onClick={() => onSelect?.(it.id)}>
          <Icon name={it.icon} size={22} />
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

// Optional second navigation level, narrow frames only (wide frames show it nested in the SideNav).
// Enabled with nav.sub; the items come from the current top item's `children`.
export function SubTabs({ items = [], current, sub, subCurrent, onSubSelect }) {
  const cur = items.find((it) => it.id === current);
  if (!sub || !cur?.children) return null;
  return (
    <nav className="sh-subs" aria-label={cur.label} {...zone('sub')}>
      {cur.children.map((c) => (
        <button key={c.id} type="button" className="sh-subs__btn" aria-current={c.id === subCurrent ? 'page' : c.open ? 'true' : undefined} onClick={() => onSubSelect?.(c.id)}>
          {c.label}{c.count != null && <span className="sh-subs__count">{c.count}</span>}
        </button>
      ))}
    </nav>
  );
}

// The primary action lives here, first child, always the same place. Narrow: full width.
// Pass a <Button> first and optional secondary buttons after it. No actions = no bar.
export function ActionBar({ children, width }) {
  const { mode } = useShell();
  return (
    <div className={`sh-actions${mode === 'game' ? ' sh-actions--game' : ''}`} {...zone('actions')}>
      <div className={`sh-actions__in${width === 'wide' ? ' sh-actions__in--wide' : ''}`}>{children}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="sh-ph">
      <div className="sh-ph__text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

// One surface with rows separated by lines. Never wrap a RowList in a Card.
export function RowList({ children }) {
  return <div className="sh-list">{children}</div>;
}

// icon: thumb glyph. cover: an image URL shown instead of the glyph. trailing: usually a <Badge>.
// onClick makes the row a button with a forward chevron. menu: a <Menu> at the end (the row is then a
// button plus the menu side by side, never a button inside a button).
export function ListRow({ icon = 'image', cover, title, subtitle, trailing, onClick, menu, muted, as: As }) {
  const Tag = As || (onClick ? 'button' : 'div');
  const row = (
    <Tag className={`sh-row${muted ? ' sh-row--muted' : ''}`} {...(Tag === 'button' ? { type: 'button' } : {})} onClick={onClick}>
      <span className={`sh-row__thumb${cover ? ' sh-row__thumb--cover' : ''}`}>{cover ? <img src={cover} alt="" loading="lazy" /> : <Icon name={icon} size={20} />}</span>
      <span className="sh-row__text">
        <b>{title}</b>
        {subtitle && <span>{subtitle}</span>}
      </span>
      {trailing}
      {onClick && <Icon name="chevronLeft" size={18} style={{ color: 'var(--color-text-faint)' }} />}
    </Tag>
  );
  if (!menu) return row;
  return <div className="sh-row sh-row--split">{row}<div className="sh-row__menu">{menu}</div></div>;
}
