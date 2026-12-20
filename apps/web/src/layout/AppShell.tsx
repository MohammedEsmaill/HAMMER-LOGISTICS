import { ChevronDown, LogOut, Menu, Star, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useOutlet } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { Bell } from '@/features/inbox/Bell';
import { HelpButton } from '@/features/guide/HelpButton';
import { useWaitingCount } from '@/features/inbox/use-inbox';
import { usePendingCounts } from '@/features/finance/receipts-api';
import { QuickSearch } from '@/features/search/QuickSearch';
import { useLookupsSync } from '@/features/lookups/api';
import { useActivityPing } from '@/features/users/activity-ping';
import { registerWorker } from '@/features/push/push';
import { WelcomeConsent } from '@/features/push/WelcomeConsent';
import { useSaveUi, useUiPrefs } from '@/features/me/ui-prefs';
import { useScreenPrefs } from '@/features/me/use-screen-prefs';
import { Spinner } from '@/components/ui/Spinner';
import { ThemeMenu } from '@/components/ThemeMenu';
import { NAV, NAV_GROUPS, sidebarEntries, type NavBadge, type NavGroup, type NavItem } from './nav';
import { useNavCounts } from './nav-counts';
import { AccountMenu, BottomNav } from './MobileBars';

const COLLAPSED_KEY = 'hl.sidebar.collapsed';

function readCollapsed(): NavGroup[] {
  try {
    return JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]') as NavGroup[];
  } catch {
    return [];
  }
}

/** The number on the approvals link: what waits for this user's step. */
function WaitingBadge() {
  const waiting = useWaitingCount();
  if (!waiting) return null;
  return (
    <span
      className="gold-fill relative ms-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold"
      aria-label={`${waiting} معاملة قيد الانتظار`}
    >
      {waiting > 99 ? '99+' : waiting}
    </span>
  );
}

/** The number on «الحركات المعلقة»: the deposits and receipts this user sees waiting. */
function PendingBadge() {
  const { data } = usePendingCounts();
  const n = (data?.deposits ?? 0) + (data?.receipts ?? 0) + (data?.requests ?? 0);
  if (!n) return null;
  return (
    <span className="gold-fill relative ms-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold" aria-label={`${n} حركة معلقة`}>
      {n > 99 ? '99+' : n}
    </span>
  );
}

/** The number beside a department's link: what waits there for this user. */
function CountBadge({ badge }: { badge: NavBadge }) {
  const { data } = useNavCounts();
  const n = data?.[badge] ?? 0;
  if (!n) return null;
  return (
    <span className="gold-fill relative ms-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold" aria-label={`${n}`}>
      {n > 99 ? '99+' : n}
    </span>
  );
}

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const { to, label, icon: Icon } = item;
  const { pathname } = useLocation();
  return (
    <NavLink
      to={to}
      end={to === '/' || to === '/shipments/new'}
      onClick={onNavigate}
      className="focus-ring relative flex h-10 items-center gap-3 rounded-xl px-3 text-muted transition-colors hover:text-ink"
    >
      {({ isActive: linked }) => {
        // «تسجيل شحنة» is its own link: the shipments list is not lit on its form
        const isActive = linked && !(to === '/shipments' && pathname === '/shipments/new');
        return (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-0 rounded-xl border border-gold/30 bg-gold/10"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            />
          )}
          <Icon className={`relative size-[18px] shrink-0 ${isActive ? 'text-gold' : ''}`} />
          <span className={`relative truncate text-[15px] ${isActive ? 'font-semibold text-ink' : ''}`}>{label}</span>
          {to === '/approvals' && <WaitingBadge />}
          {to === '/pending' && <PendingBadge />}
          {item.badge && <CountBadge badge={item.badge} />}
        </>
        );
      }}
    </NavLink>
  );
}

/** Home on top, then the sections; a section with nothing for this user does not show. */
function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { canAny, user } = useAuth();
  const location = useLocation();
  const top = NAV.filter((item) => !item.group && (item.any.length === 0 || canAny(...item.any)));
  const items: NavItem[] = [...top, ...sidebarEntries(user?.roles ?? [], canAny)];
  const [collapsed, setCollapsed] = useState<NavGroup[]>(readCollapsed);
  const toggle = (group: NavGroup) => {
    const next = collapsed.includes(group) ? collapsed.filter((g) => g !== group) : [...collapsed, group];
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
    } catch {
      // a private window keeps it for this visit only
    }
  };

  return (
    // ltr on the scrolling box puts its scrollbar on the screen's edge; the content stays rtl
    <nav dir="ltr" className="h-full overflow-y-auto" aria-label="القائمة الرئيسية">
      <div dir="rtl" className="flex min-h-full flex-col p-4">
      <div className="mb-6 flex items-center gap-3 px-2">
        <img src="/logo-mark.png" alt="" className="w-10" />
        <div dir="ltr" className="text-start leading-tight">
          <div className="gold-text text-sm font-bold tracking-widest whitespace-nowrap">
            HAMMER LINE
          </div>
          <div className="text-[9px] tracking-[0.14em] whitespace-nowrap text-muted">
            SHIPPING &amp; LOGISTICS
          </div>
        </div>
      </div>
      <div className="space-y-1">
        {items
          .filter((i) => !i.group)
          .map((item) => (
            <SidebarLink key={item.to} item={item} onNavigate={onNavigate} />
          ))}
      </div>
      <Favorites onNavigate={onNavigate} />
      {NAV_GROUPS.map((group) => {
        const list = items.filter((i) => i.group === group.key);
        if (list.length === 0) return null;
        const holdsCurrent = list.some((i) => location.pathname.startsWith(i.to.split('?')[0]));
        // the section of the open page stays open
        const open = holdsCurrent || !collapsed.includes(group.key);
        return (
          <div key={group.key} className="mt-4">
            <button
              type="button"
              onClick={() => toggle(group.key)}
              aria-expanded={open}
              className="focus-ring flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold tracking-wide text-muted/80 hover:text-ink"
            >
              <span className="flex-1 text-start">{group.label}</span>
              <ChevronDown className={`size-4 transition-transform ${open ? '' : 'rotate-90'}`} />
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-1 overflow-hidden pt-1"
                >
                  {list.map((item) => (
                    <SidebarLink key={`${group.key}${item.to}`} item={item} onNavigate={onNavigate} />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      </div>
    </nav>
  );
}

/** ⭐ «المفضلة»: the pages and records the user starred, above the sections. */
function Favorites({ onNavigate }: { onNavigate?: () => void }) {
  const { favorites } = useUiPrefs();
  const location = useLocation();
  if (!favorites.length) return null;
  return (
    <div className="mt-4">
      <div className="px-3 py-1.5 text-xs font-bold tracking-wide text-muted/80">⭐ المفضلة</div>
      <div className="space-y-1">
        {favorites.map((f) => {
          const here = location.pathname + location.search === f.path;
          return (
            <Link
              key={f.path}
              to={f.path}
              onClick={onNavigate}
              className={`focus-ring flex h-9 items-center gap-3 rounded-xl px-3 text-[14px] transition-colors hover:text-ink ${here ? 'bg-gold/10 font-semibold text-ink' : 'text-muted'}`}
            >
              <Star className="size-4 shrink-0 fill-gold text-gold" />
              <span className="truncate">{f.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** ⭐ in the top bar: this page (with its filters) in «المفضلة», or out of it. */
function StarButton({ title }: { title: string }) {
  const { favorites } = useUiPrefs();
  const save = useSaveUi();
  const location = useLocation();
  const path = location.pathname + location.search;
  const on = favorites.some((f) => f.path === path);
  const toggle = () => {
    // the page's own heading names it best (a shipment's file number), else the section
    const heading = document.querySelector('main h2')?.textContent?.trim();
    const label = (heading && heading !== title ? `${title} · ${heading}` : title).slice(0, 80);
    save((p) => ({
      ...p,
      favorites: on ? p.favorites.filter((f) => f.path !== path) : [...p.favorites, { path, label }].slice(-30),
    }));
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className="focus-ring shrink-0 rounded-lg p-1.5 text-muted hover:text-gold"
      aria-pressed={on}
      title={on ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
      aria-label={on ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
    >
      <Star className={`size-4 ${on ? 'fill-gold text-gold' : ''}`} />
    </button>
  );
}

function PageFallback() {
  return (
    <div className="grid h-64 place-items-center text-gold">
      <Spinner className="size-8" />
    </div>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const outlet = useOutlet();
  const [drawer, setDrawer] = useState(false);
  useLookupsSync();
  // الحضور وساعات العمل: a ping each minute while the user works
  useActivityPing();
  // the service worker that shows the alerts with the site closed
  useEffect(registerWorker, []);
  // the user's own screens: start page, remembered filters, density
  useScreenPrefs();
  const current =
    location.pathname.startsWith('/me')
      ? { label: 'إعداداتي' }
      : NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)));

  return (
    // on a wide screen the page scrolls in its own column, so its scrollbar sits beside
    // the sidebar (ltr box, rtl content), and the sidebar's is on the screen's edge
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible">
      <aside className="hidden h-screen w-64 shrink-0 border-e border-line bg-surface lg:block">
        <Sidebar />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              className="fixed inset-y-0 right-0 z-50 w-72 border-s border-line bg-surface lg:hidden"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            >
              <button
                className="focus-ring absolute top-4 left-4 rounded-lg p-2 text-muted"
                onClick={() => setDrawer(false)}
                aria-label="إغلاق القائمة"
              >
                <X className="size-5" />
              </button>
              <Sidebar onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div dir="ltr" className="min-w-0 flex-1 lg:overflow-y-auto print:overflow-visible">
      <div dir="rtl" className="flex min-h-full flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-line bg-bg/80 ps-1 pe-2 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-6">
          <button
            className="focus-ring grid size-11 shrink-0 place-items-center rounded-lg text-muted lg:hidden"
            onClick={() => setDrawer(true)}
            aria-label="فتح القائمة"
          >
            <Menu className="size-5" />
          </button>
          <h1 className="min-w-0 truncate text-base font-semibold sm:text-lg">{current?.label ?? ''}</h1>
          {current?.label && location.pathname !== '/' && !location.pathname.startsWith('/me') && (
            <span className="hidden sm:contents">
              <StarButton title={current.label} />
            </span>
          )}
          {/* the phone keeps search, the bell and the account menu; the rest sits in that menu */}
          <div className="ms-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
            <QuickSearch />
            <HelpButton className="hidden sm:inline-flex" />
            <Bell />
            <ThemeMenu className="hidden sm:block" />
            <span className="sm:hidden">
              <AccountMenu title={current?.label} />
            </span>
            <Link to="/me" title="إعداداتي" className="focus-ring hidden items-center gap-2 rounded-xl p-1 hover:bg-surface-2 sm:flex">
              <div className="hidden text-end sm:block">
                <div className="text-sm font-semibold">{user?.name}</div>
                <div className="text-xs text-muted">{user?.role.name}</div>
              </div>
              <div className="gold-fill grid size-9 place-items-center rounded-full text-sm font-bold">
                {user?.name.trim().charAt(0)}
              </div>
            </Link>
            <button
              onClick={() => void logout()}
              className="focus-ring hidden rounded-xl p-2.5 text-muted hover:text-danger sm:block"
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut className="size-5 -scale-x-100" />
            </button>
          </div>
        </header>

        <WelcomeConsent />
        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6 print:pb-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              <Suspense fallback={<PageFallback />}>{outlet}</Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      </div>
      <BottomNav onMore={() => setDrawer(true)} />
    </div>
  );
}
