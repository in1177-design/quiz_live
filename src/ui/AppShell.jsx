import { createContext, useContext } from 'react';
import { Icon } from './Icon.jsx';

// The fixed frame of the app. Two modes, one set of parts:
//   mode="creator"  calm, dense, admin tokens. Side nav on a wide frame, bottom tabs on a narrow one.
//   mode="game"     big and bold, game tokens. No navigation.
// The wide/narrow switch is a container query on the frame itself (720px), so the same code
// works in a phone-sized preview and in a real window. Only the content area scrolls.
// Live demo: /#/shell
const ShellContext = createContext({ mode: 'creator' });
const useShell = () => useContext(ShellContext);

// Placeholder mark. The name and logo are replaced once decided (one place: this component).
export function BrandMark({ name = 'Class Quest', compact }) {
  return (
    <div className="sh-brand">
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
// progress: a <SegmentedProgress> for game mode. width: 'narrow' (560) | 'wide' (880) for game content.
export function AppShell({ mode = 'creator', nav, title, tools, brand, start, end, progress, actions, width = 'narrow', children }) {
  const game = mode === 'game';
  return (
    <ShellContext.Provider value={{ mode }}>
      <div className="sh-frame"><div className={`sh ${game ? "theme-game sh--game" : "theme-admin sh--creator"}`}>
        {!game && nav && <SideNav {...nav} brand={brand} />}
        <div className="sh-main">
          <TopBar title={title} tools={tools} brand={brand} start={start} end={end} />
          {game && progress}
          <div className="sh-scroll">
            <div className={`sh-content${game ? ` sh-content--${width}` : ''}`}>{children}</div>
          </div>
          {actions && <ActionBar width={width}>{actions}</ActionBar>}
          {!game && nav && <BottomTabs {...nav} />}
        </div>
      </div></div>
    </ShellContext.Provider>
  );
}

// Creator: brand (narrow only) + screen title (wide only) + tools at the end.
// Game: start slot, centred title, end slot. The start slot holds the back/exit arrow.
export function TopBar({ title, tools, brand, start, end }) {
  const { mode } = useShell();
  if (mode === 'game') {
    return (
      <header className="sh-top sh-top--game">
        <div className="sh-top__side">{start}</div>
        <div className="sh-top__mid">{title}</div>
        <div className="sh-top__side sh-top__side--end">{end}</div>
      </header>
    );
  }
  return (
    <header className="sh-top">
      <div className="sh-top__brand">{brand || <BrandMark />}</div>
      <span className="sh-top__title">{title}</span>
      <div className="sh-top__tools">{tools}</div>
    </header>
  );
}

function NavButton({ item, current, onSelect }) {
  const on = item.id === current;
  return (
    <button type="button" className="sh-nav__btn" aria-current={on ? 'page' : undefined} onClick={() => onSelect?.(item.id)}>
      <Icon name={item.icon} size={20} />
      <span>{item.label}</span>
      {item.badge && <span className="sh-nav__badge">{item.badge}</span>}
    </button>
  );
}

// Wide frames only (hidden below 720px). Items on top, optional footer items pinned to the bottom.
export function SideNav({ items = [], footer = [], current, onSelect, brand }) {
  return (
    <aside className="sh-side" aria-label="ניווט ראשי">
      <div className="sh-side__brand">{brand || <BrandMark />}</div>
      <nav className="sh-side__list">
        {items.map((it) => <NavButton key={it.id} item={it} current={current} onSelect={onSelect} />)}
      </nav>
      {footer.length > 0 && (
        <nav className="sh-side__foot">
          {footer.map((it) => <NavButton key={it.id} item={it} current={current} onSelect={onSelect} />)}
        </nav>
      )}
    </aside>
  );
}

// Narrow frames only (hidden from 720px). Same destinations as the SideNav; footer items are not shown.
export function BottomTabs({ items = [], current, onSelect }) {
  return (
    <nav className="sh-tabs" aria-label="ניווט ראשי">
      {items.map((it) => (
        <button key={it.id} type="button" className="sh-tabs__btn" aria-current={it.id === current ? 'page' : undefined} onClick={() => onSelect?.(it.id)}>
          <Icon name={it.icon} size={22} />
          <span>{it.label}</span>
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
    <div className={`sh-actions${mode === 'game' ? ' sh-actions--game' : ''}`}>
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

// icon: thumb glyph. trailing: usually a <Badge>. onClick makes the row a button with a forward chevron.
export function ListRow({ icon = 'image', title, subtitle, trailing, onClick, as: As }) {
  const Tag = As || (onClick ? 'button' : 'div');
  return (
    <Tag className="sh-row" {...(Tag === 'button' ? { type: 'button' } : {})} onClick={onClick}>
      <span className="sh-row__thumb"><Icon name={icon} size={20} /></span>
      <span className="sh-row__text">
        <b>{title}</b>
        {subtitle && <span>{subtitle}</span>}
      </span>
      {trailing}
      {onClick && <Icon name="chevronLeft" size={18} style={{ color: 'var(--color-text-faint)' }} />}
    </Tag>
  );
}

