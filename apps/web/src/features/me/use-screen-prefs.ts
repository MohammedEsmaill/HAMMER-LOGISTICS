import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { NAV } from '@/layout/nav';
import { useSaveUi, useUiPrefs } from './ui-prefs';

/** The list pages whose filters are remembered: the sidebar's own pages. */
const LISTS = new Set(NAV.filter((n) => n.to !== '/').map((n) => n.to));

/**
 * The user's screens applied as they move: the start page after logging in, each list's
 * last filters back when it is opened again from elsewhere, and the table density.
 */
export function useScreenPrefs() {
  const prefs = useUiPrefs();
  const save = useSaveUi();
  const location = useLocation();
  const navigate = useNavigate();
  const last = useRef<{ path: string; search: string } | null>(null);

  // the start page, once per opening of the app
  useEffect(() => {
    if (prefs.startPage === '/' || location.pathname !== '/') return;
    try {
      if (sessionStorage.getItem('hl.started')) return;
      sessionStorage.setItem('hl.started', '1');
    } catch {
      return;
    }
    navigate(prefs.startPage, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the choices arrive
  }, [prefs.startPage]);

  useEffect(() => {
    const { pathname, search } = location;
    const before = last.current;
    last.current = { path: pathname, search };
    if (!prefs.rememberFilters || !LISTS.has(pathname)) return;
    const kept = prefs.filters[pathname] ?? '';
    // opened from elsewhere with no filter: the last ones back
    if (before?.path !== pathname && !search && kept) {
      navigate(`${pathname}${kept}`, { replace: true });
      return;
    }
    // the filters as they are now (cleared too) are kept for the next time
    if (search !== kept) save((p) => ({ ...p, filters: { ...p.filters, [pathname]: search } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on each move
  }, [location.pathname, location.search]);

  useEffect(() => {
    document.documentElement.classList.toggle('density-compact', prefs.density === 'compact');
  }, [prefs.density]);
}
