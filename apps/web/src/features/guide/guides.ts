import { useAuth } from '@/auth/auth-context';
import { GUIDE_ORDER, MANAGER_GUIDE, ROLE_GUIDES, type RoleGuide } from './content';

/** Who sees every role's guide: the CEO, the head manager, and the tester (trying everything). */
const SEES_ALL = new Set(['HEAD_MANAGER', 'TESTER']);

export interface GuideChoice {
  key: string;
  guide: RoleGuide;
}

/** The guides this user may read: their own roles', or every role's for the managers. */
export function useGuides(): GuideChoice[] {
  const { user } = useAuth();
  if (!user) return [];
  const roles = user.roles?.length ? user.roles : [user.role.name];
  const all = user.role.isSystem || roles.some((r) => SEES_ALL.has(r));
  if (all)
    return [{ key: 'MANAGER', guide: MANAGER_GUIDE }, ...GUIDE_ORDER.map((k) => ({ key: k, guide: ROLE_GUIDES[k] }))];
  const own = roles.filter((r) => ROLE_GUIDES[r]).map((k) => ({ key: k, guide: ROLE_GUIDES[k] }));
  return own;
}

export const guideByKey = (key: string): RoleGuide | null => (key === 'MANAGER' ? MANAGER_GUIDE : (ROLE_GUIDES[key] ?? null));
