import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { STATIC_DATA } from '@/lib/query-client';

export type TransportKind = 'SEA' | 'AIR';
export const KINDS: Record<TransportKind, string> = { SEA: 'بحري', AIR: 'جوي' };

export interface Country {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
}

export interface Port {
  id: number;
  name: string;
  code: string | null;
  kind: TransportKind;
  countryId: number;
  isEgyptian: boolean;
  /** the trucking group (الإسكندرية, السخنة ...): picks the transport supplier */
  transportGroup?: string | null;
  country: { code: string; nameAr: string; nameEn?: string };
  /** shipments in the last 12 months (the list is ordered by it) */
  shipments?: number;
  /** how many records use it (none: it may be deleted) */
  uses?: number;
  /** false: stopped, off the pickers, kept on the old records */
  isActive?: boolean;
}

export interface LookupRow {
  id: number;
  name: string;
  kind?: TransportKind;
  sortOrder?: number;
  /** shipments in the last 12 months (carriers; the list is ordered by it) */
  shipments?: number;
  portId?: number | null;
  port?: { id: number; name: string; code: string | null } | null;
  /** storage yards: the default سماح الحراسة, in days */
  storageFreeDays?: number | null;
  /** carriers: the tracking page, {no} becomes the container or bill number */
  trackingUrl?: string | null;
  /** carriers: a forwarder (NVOCC) */
  isForwarder?: boolean;
  /** how many records use it (none: it may be deleted) */
  uses?: number;
  /** false: stopped, off the pickers, kept on the old records */
  isActive?: boolean;
}

/**
 * The rows a picker offers: the active ones, and those already chosen (a stopped one
 * stays on the old records it is on).
 */
export function pickable<T extends { id: number; isActive?: boolean }>(rows: T[], ...keep: (number | string | null | undefined)[]): T[] {
  const kept = new Set(keep.filter((k) => k !== null && k !== undefined && k !== '').map(Number));
  return rows.filter((r) => r.isActive !== false || kept.has(r.id));
}

export type SimpleLookup = 'carriers' | 'storage-yards' | 'free-zones' | 'inspection-authorities' | 'document-types' | 'declarants' | 'zones' | 'transport-suppliers';

export interface PortsFilter {
  kind?: TransportKind;
  egyptian?: boolean;
}

/**
 * Every list is fetched whole and filtered in the browser: they are small, rarely
 * change, and are cached for an hour (and across reloads), so forms open instantly.
 */
export const lookupKeys = {
  all: ['lookups'] as const,
  countries: ['lookups', 'countries'] as const,
  ports: ['lookups', 'ports'] as const,
  simple: (lookup: SimpleLookup) => ['lookups', lookup] as const,
};

export const useCountries = () =>
  useQuery({ queryKey: lookupKeys.countries, queryFn: () => api.get<Country[]>('/lookups/countries'), ...STATIC_DATA });

export const usePorts = (filter: PortsFilter = {}) =>
  useQuery({
    queryKey: lookupKeys.ports,
    queryFn: () => api.get<Port[]>('/lookups/ports'),
    ...STATIC_DATA,
    select: (ports) =>
      ports.filter(
        (p) =>
          (!filter.kind || p.kind === filter.kind) &&
          (filter.egyptian === undefined || p.isEgyptian === filter.egyptian),
      ),
  });

export const useLookup = (lookup: SimpleLookup, filter: { kind?: TransportKind; portId?: number } = {}) =>
  useQuery({
    queryKey: lookupKeys.simple(lookup),
    queryFn: () => api.get<LookupRow[]>(`/lookups/${lookup}`),
    ...STATIC_DATA,
    select: (rows) =>
      rows.filter((r) => (!filter.kind || r.kind === filter.kind) && (!filter.portId || r.portId === filter.portId)),
  });

export const lookupsApi = {
  createPort: (input: { name: string; kind: TransportKind; code?: string; countryId: number }) =>
    api.post<Port>('/lookups/ports', input),
  updatePort: (id: number, input: { name?: string; code?: string; transportGroup?: string | null; isActive?: boolean }) => api.patch<Port>(`/lookups/ports/${id}`, input),
  removePort: (id: number) => api.delete(`/lookups/ports/${id}`),
  create: (lookup: SimpleLookup, input: { name: string; kind?: TransportKind; sortOrder?: number; portId?: number; storageFreeDays?: number; trackingUrl?: string; isForwarder?: boolean }) =>
    api.post<LookupRow>(`/lookups/${lookup}`, input),
  update: (lookup: SimpleLookup, id: number, input: { name?: string; isActive?: boolean; sortOrder?: number; portId?: number | null; storageFreeDays?: number | null; trackingUrl?: string | null; isForwarder?: boolean }) =>
    api.patch<LookupRow>(`/lookups/${lookup}/${id}`, input),
  remove: (lookup: SimpleLookup, id: number) => api.delete(`/lookups/${lookup}/${id}`),
};

const VERSION_KEY = 'hl.lookups.version';

/**
 * Keeps the fixed lists the same on every device: asks for their version every minute
 * (and when the window gets the focus back), and fetches them again when it changed, so
 * what one user adds shows on the others within a minute, with no reload.
 */
export function useLookupsSync() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['lookups-version'],
    queryFn: () => api.get<{ version: string }>('/lookups/version'),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
  const version = data?.version;
  // the version this tab has its lists of: at first, the one the saved lists came with
  const held = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!version) return;
    if (held.current === undefined) {
      try {
        held.current = localStorage.getItem(VERSION_KEY);
      } catch {
        held.current = null;
      }
    }
    if (held.current === version) return;
    held.current = version;
    try {
      localStorage.setItem(VERSION_KEY, version);
    } catch {
      /* the lists are fetched again on the next load */
    }
    void qc.invalidateQueries({ queryKey: lookupKeys.all });
  }, [version, qc]);
}
