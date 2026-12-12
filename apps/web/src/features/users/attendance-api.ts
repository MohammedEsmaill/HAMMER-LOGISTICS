import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export interface AttendanceUser {
  id: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

export interface AttendanceDayRow {
  user: AttendanceUser;
  firstAt: string | null;
  lastAt: string | null;
  presenceMin: number;
  activeMin: number;
  operations: number;
  online: boolean;
  spans: { from: string; to: string }[];
  signs: { action: 'LOGIN' | 'LOGOUT'; at: string; ip: string | null }[];
}

export interface AttendanceMonthRow {
  user: AttendanceUser;
  days: number;
  totalMin: number;
  averageMin: number;
  operations: number;
  perDay: Record<string, number>;
}

export const useAttendanceDay = (date: string) =>
  useQuery({
    queryKey: ['attendance', 'day', date],
    queryFn: () => api.get<{ day: string; from: string; to: string; rows: AttendanceDayRow[] }>('/attendance/day', { date }),
    refetchInterval: 60_000,
  });

export const useAttendanceMonth = (month: string, enabled: boolean) =>
  useQuery({
    queryKey: ['attendance', 'month', month],
    queryFn: () => api.get<{ month: string; rows: AttendanceMonthRow[] }>('/attendance/month', { month }),
    enabled,
  });

/** Minutes as «6س 25د». */
export const hm = (min: number) => (min ? `${Math.floor(min / 60)}س ${String(min % 60).padStart(2, '0')}د` : '—');

export const clock = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Cairo' }).format(new Date(iso)) : '—';
