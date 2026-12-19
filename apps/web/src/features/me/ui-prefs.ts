import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAuth } from '@/auth/auth-context';
import { api } from '@/lib/api-client';

export interface TableColumns {
  hidden: string[];
  order: string[];
}
export interface Favorite {
  path: string;
  label: string;
}
/** «إعداداتي»: the user's own screens, kept on the server so every device has them. */
export interface UiPrefs {
  columns: Record<string, TableColumns>;
  filters: Record<string, string>;
  favorites: Favorite[];
  startPage: string;
  density: 'comfortable' | 'compact';
  rememberFilters: boolean;
}

export const DEFAULT_UI: UiPrefs = { columns: {}, filters: {}, favorites: [], startPage: '/', density: 'comfortable', rememberFilters: true };
const KEY = ['ui-prefs'] as const;

export function useUiPrefs(): UiPrefs {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => api.get<UiPrefs>('/me/ui-prefs'),
    enabled: !!user && user.accountType !== 'CLIENT',
    staleTime: Infinity,
  });
  return data ?? DEFAULT_UI;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** A change to the user's screens: shown at once, sent to the server a moment later (batched). */
export function useSaveUi() {
  const qc = useQueryClient();
  return useCallback(
    (change: (p: UiPrefs) => UiPrefs) => {
      const next = change(qc.getQueryData<UiPrefs>(KEY) ?? DEFAULT_UI);
      qc.setQueryData(KEY, next);
      clearTimeout(timer);
      timer = setTimeout(() => {
        void api.put<UiPrefs>('/me/ui-prefs', { uiPrefs: qc.getQueryData<UiPrefs>(KEY) ?? next }).catch(() => undefined);
      }, 600);
    },
    [qc],
  );
}

/** A table's own key: the page, and its columns (so two tables on one page differ). */
export function tableKey(pathname: string, headers: string[]) {
  let h = 0;
  for (const c of headers.join('|')) h = (h * 31 + c.charCodeAt(0)) | 0;
  return `${pathname.replace(/\/\d+(?=\/|$)/g, '/:id')}:${(h >>> 0).toString(36)}`;
}
