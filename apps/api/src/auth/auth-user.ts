import { AccountType } from '@prisma/client';
import { HEAD_MANAGER_ROLE, Permission } from './permissions';

/** The authenticated user attached to every request by JwtAuthGuard. */
export interface AuthUser {
  id: number;
  email: string;
  accountType: AccountType;
  employeeId: number | null;
  clearerId: number | null;
  /** The main role; isSystem when any of the user's roles is the CEO's. */
  role: { id: number; name: string; isSystem: boolean };
  /** The names of all the user's roles, the main one first. */
  roles: string[];
  permissions: ReadonlySet<Permission>;
  /**
   * The clients whose shipment accounts, statements, invoices and ledger this user works on
   * as their accountant; null: every client. Set for the client accountant (the role, or an
   * employee of any role named as a client's accountant), who sees their own clients only.
   */
  clientIds: number[] | null;
  /** account CLIENT: the client whose portal it is (its shipments only); null for the staff */
  portalClientId: number | null;
}

/** The role of the client accountants: their own clients only. */
export const CLIENT_ACCOUNTANT_ROLE = 'CLIENT_ACCOUNTANT';

/** What the employee named as a client's accountant may do on that client's shipments. */
export const CLIENT_ACCOUNTANT_GRANT = [
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.client-ledger.view',
] as const satisfies readonly Permission[];

/** Whoever holds one of these sees every client's account (managers, collections). */
export const ALL_CLIENTS = [
  'finance.approve',
  'finance.manager_approve',
  'finance.review',
  'finance.collections.manage',
] as const satisfies readonly Permission[];

/** May this user work on this client's account (the statement, the invoices, the ledger)? */
export function ownsClient(user: AuthUser, clientId: number): boolean {
  return user.clientIds === null || user.clientIds.includes(clientId);
}

/** The CEO or the head manager: the CEO's own actions outside approving and roles. */
export function isTopManager(user: AuthUser): boolean {
  return user.role.isSystem || user.roles.includes(HEAD_MANAGER_ROLE);
}

export function can(user: AuthUser, permission: Permission): boolean {
  return user.role.isSystem || user.permissions.has(permission);
}
