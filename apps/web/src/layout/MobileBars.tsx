import { CircleHelp, LogOut, Menu, Moon, Settings, Star, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { HelpDrawer } from '@/features/guide/HelpButton';
import { useWaitingCount } from '@/features/inbox/use-inbox';
import { usePendingCounts } from '@/features/finance/receipts-api';
import { useSaveUi, useUiPrefs } from '@/features/me/ui-prefs';
import { useTheme } from '@/lib/use-theme';
import { NAV, sidebarEntries, type NavItem } from './nav';
import { useNavCounts } from './nav-counts';

/**
 * The phone's account menu (under the avatar): the user, «إعداداتي», this page in the
 * favorites, its help, the look and logging out: what the wide top bar shows as icons.
 */
export function AccountMenu({ title }: { title?: string }) {
  const { user, logout } = useAuth();
  const { theme, setMode } = useTheme();
  const { favorites } = useUiPrefs();
  const save = useSaveUi();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = location.pathname + location.search;
  const starred = favorites.some((f) => f.path === path);
  const canStar = !!title && location.pathname !== '/' && !location.pathname.startsWith('/me');

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const star = () => {
    const heading = document.querySelector('main h2')?.textContent?.trim();
    const label = (heading && heading !== title ? `${title} · ${heading}` : title!).slice(0, 80);
    save((p) => ({
      ...p,
      favorites: starred ? p.favorites.filter((f) => f.path !== path) : [...p.favorites, { path, label }].slice(-30),
    }));
    setOpen(false);
  };
  const item = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-[15px] hover:bg-gold/10';

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="focus-ring grid size-11 place-items-center rounded-full"
        aria-label="قائمة الحساب"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="gold-fill grid size-9 place-items-center rounded-full text-sm font-bold">{user?.name.trim().charAt(0)}</span>
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-full z-50 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
          <div className="border-b border-line px-3 pt-2 pb-2.5">
            <div className="truncate font-bold">{user?.name}</div>
            <div className="text-xs text-muted">{user?.role.name}</div>
          </div>
          <Link to="/me" role="menuitem" className={item}>
            <Settings className="size-5 text-muted" /> إعداداتي
          </Link>
          {canStar && (
            <button type="button" role="menuitem" onClick={star} className={item}>
              <Star className={`size-5 ${starred ? 'fill-gold text-gold' : 'text-muted'}`} /> {starred ? 'إزالة من المفضلة' : 'أضف هذه الصفحة للمفضلة'}
            </button>
          )}
          {!location.pathname.startsWith('/guide') && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setHelp(true);
              }}
              className={item}
            >
              <CircleHelp className="size-5 text-muted" /> شرح هذه الصفحة
            </button>
          )}
          <button type="button" role="menuitem" onClick={() => setMode(theme === 'dark' ? 'light' : 'dark')} className={item}>
            {theme === 'dark' ? <Sun className="size-5 text-muted" /> : <Moon className="size-5 text-muted" />}
            {theme === 'dark' ? 'المظهر الفاتح' : 'المظهر الداكن'}
          </button>
          <button type="button" role="menuitem" onClick={() => void logout()} className={`${item} text-danger`}>
            <LogOut className="size-5 -scale-x-100" /> تسجيل الخروج
          </button>
        </div>
      )}
      <HelpDrawer open={help} onClose={() => setHelp(false)} />
    </div>
  );
}

/** The number a bottom tab carries: what waits there. */
function useBadge(item: NavItem) {
  const waiting = useWaitingCount();
  const { data: pending } = usePendingCounts();
  const { data: counts } = useNavCounts();
  if (item.to === '/approvals') return waiting ?? 0;
  if (item.to === '/pending') return (pending?.deposits ?? 0) + (pending?.receipts ?? 0) + (pending?.requests ?? 0);
  return item.badge ? (counts?.[item.badge] ?? 0) : 0;
}

function Tab({ item }: { item: NavItem }) {
  const n = useBadge(item);
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        `focus-ring relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] ${isActive ? 'font-bold text-gold' : 'text-muted'}`
      }
    >
      <span className="relative">
        <Icon className="size-[22px]" />
        {n > 0 && (
          <span className="gold-fill absolute -top-1.5 -start-2.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold">{n > 99 ? '99+' : n}</span>
        )}
      </span>
      <span className="max-w-full truncate">{item.label}</span>
    </NavLink>
  );
}

/**
 * The phone and tablet's bottom bar: home and the user's first three sections (their own
 * department first), and «المزيد» for the full menu.
 */
export function BottomNav({ onMore }: { onMore: () => void }) {
  const { user, canAny } = useAuth();
  const home = NAV.find((n) => n.to === '/');
  const entries = sidebarEntries(user?.roles ?? [], canAny)
    .filter((e) => !e.to.includes('?') && e.to !== '/guide')
    .slice(0, 3);
  const tabs = [...(home ? [home] : []), ...entries];
  return (
    <nav
      aria-label="الأقسام الرئيسية"
      className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch gap-1 border-t border-line bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden"
    >
      {tabs.map((t) => (
        <Tab key={t.to} item={t} />
      ))}
      <button type="button" onClick={onMore} className="focus-ring flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] text-muted">
        <Menu className="size-[22px]" />
        المزيد
      </button>
    </nav>
  );
}
