import { createContext, useContext } from 'react';

/** What the screen shows. */
export type Theme = 'dark' | 'light';
/** What the user picked: follow the device (the default), or always light / dark. */
export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeValue {
  theme: Theme;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export const ThemeContext = createContext<ThemeValue | null>(null);

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>');
  return value;
}
