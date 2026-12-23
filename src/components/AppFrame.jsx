import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppShell, Button } from '../ui';
import { isLiveSite } from '../ui/shellZones.js';
import { auth } from '../auth/index.js';
import { isAdmin } from '../data/index.js';
import { useAuthUser } from '../pages/auth/useAuthUser.js';

// The real app frame (logo, side nav, top bar, content) around an owner screen. One place that
// knows the destinations, so a new screen only passes its title, crumbs and actions.
// Zones are named in the shell sketch (https://claude.ai/artifact/NgasPPGGVwLbfziE6zM3Us#zones).
const ITEMS = [
  { id: 'games', label: 'המשחקים שלי', icon: 'grid', to: '/admin' },
  { id: 'events', label: 'אירועים', icon: 'calendar', to: '/quest-host' },
  { id: 'account', label: 'חשבון', icon: 'user', to: '/account' },
];
const USERS = { id: 'users', label: 'ניהול משתמשים', icon: 'shield', badge: 'מנהלת', to: '/users' };
const DASH = { id: 'dashboard', label: 'לוח בקרה', icon: 'podium', badge: 'מנהלת', to: '/dashboard' };
const STYLE = { id: 'style', label: 'מדריך סגנון', icon: 'palette', to: '/style' };
const SPEC = { id: 'spec', label: 'מסמך איפיון', icon: 'file', href: 'https://claude.ai/artifact/SB2GVQJH1hLWFaW1mrdVwz' };
const LEGACY = { id: 'legacy', label: 'מסך פתיחה ישן', icon: 'home', to: '/legacy-start' };
const ALL = [...ITEMS, USERS, DASH, STYLE, LEGACY];

// sub: optional second level under one nav item (default "המשחקים שלי"): { items: [{ id, label, count?, icon? }], current, onSelect, parent? }.
// width: 'full' lifts the 960px content cap (style guide).
// onNavigate(id): optional; called before leaving by the side nav (e.g. to save). Return true when it
// handled the move itself (e.g. 'games' while already on /admin closes the editor).
export default function AppFrame({ title, crumbs, actions, sub, width, onNavigate, children }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [user] = useAuthUser();
  const [admin, setAdmin] = useState(false);
  useEffect(() => { if (user && !user.anonymous) isAdmin().then(setAdmin); else setAdmin(false); }, [user?.uid]);
  const current = ALL.find((it) => pathname.startsWith(it.to))?.id;
  const parent = sub?.parent || 'games';
  const navItems = sub ? ITEMS.map((it) => (it.id === parent ? { ...it, children: sub.items } : it)) : ITEMS;
  // On the live site the rows USERS, SPEC, LEGACY are hidden (display only; the routes stay).
  const live = isLiveSite(window.location.hostname);
  const footer = [...(admin && !live ? [USERS] : []), ...(admin && import.meta.env.DEV ? [DASH, STYLE] : []), ...(admin && !live ? [SPEC] : []), ...(live ? [] : [LEGACY])].map((it) => (sub && it.id === parent ? { ...it, children: sub.items } : it));
  const go = async (id) => {
    if (id === 'spec') { window.open(SPEC.href, '_blank', 'noopener'); return; }
    if (onNavigate && (await onNavigate(id))) return;
    nav(ALL.find((it) => it.id === id).to);
  };
  const tools = (
    <>
      {user && <Button variant="ghost" size="sm" onClick={() => auth.signOut()}>התנתקות</Button>}
      <button type="button" className="sh-avatar" title={user?.email} aria-label="חשבון" onClick={() => go('account')}>{(user?.name || '?').trim().charAt(0)}</button>
    </>
  );
  return (
    <div style={{ position: 'fixed', inset: 0 }} dir="rtl">
      <AppShell nav={{ items: navItems, footer, current, onSelect: go, ...(sub ? { sub: true, subCurrent: sub.current, onSubSelect: sub.onSelect } : null) }} title={title} crumbs={crumbs} tools={tools} actions={actions} width={width}>
        {children}
      </AppShell>
    </div>
  );
}
