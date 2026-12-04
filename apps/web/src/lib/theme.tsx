import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ThemeContext, type Theme, type ThemeMode } from './use-theme';

/** The preferred mode, kept in a cookie for a year (index.html reads it before the app loads). */
const COOKIE = 'hammerline-theme';
const OLD_KEY = 'hammerline-theme';
const MODES: ThemeMode[] = ['system', 'light', 'dark'];

function readMode(): ThemeMode {
  const m = document.cookie.match(/(?:^|;\s*)hammerline-theme=(system|light|dark)/);
  if (m) return m[1] as ThemeMode;
  // the old choice (before the cookie), kept once
  try {
    const old = localStorage.getItem(OLD_KEY);
    if (old === 'light' || old === 'dark') return old;
  } catch {
    // private mode
  }
  return 'system';
}

function writeMode(mode: ThemeMode) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE}=${mode}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    // private mode
  }
}

const deviceQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

/** System (the device's setting) by default; light or dark when picked. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  const [deviceDark, setDeviceDark] = useState(() => deviceQuery().matches);

  // the device switching (night mode on a schedule) shows at once
  useEffect(() => {
    const q = deviceQuery();
    const onChange = (e: MediaQueryListEvent) => setDeviceDark(e.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);

  const theme: Theme = mode === 'system' ? (deviceDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0b0d' : '#f6f3ec');
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      mode,
      setMode: (m: ThemeMode) => {
        if (!MODES.includes(m)) return;
        writeMode(m);
        setModeState(m);
      },
    }),
    [theme, mode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
