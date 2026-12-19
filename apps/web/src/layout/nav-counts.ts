import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { NavBadge } from './nav';

/** The numbers beside the sidebar's department links, read again every two minutes. */
export const useNavCounts = () =>
  useQuery({
    queryKey: ['nav-counts'],
    queryFn: () => api.get<Partial<Record<NavBadge, number>>>('/dashboard/nav-counts'),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });
