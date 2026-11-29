import { useAuth } from '@/auth/auth-context';
import type { Shipment } from './api';

/**
 * SCAN alone works (edits, customs tab, inspections, stages) on the shipments it
 * registered only; the others it sees. The API checks the same.
 */
export function useMayWorkOn(shipment: Pick<Shipment, 'createdBy'>) {
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const scanOnly = !user?.role.isSystem && roles.length > 0 && roles.every((r) => r === 'SCAN');
  return !scanOnly || shipment.createdBy.id === user?.id;
}

/** A role that edits only what its user recorded (TESTER); never the CEO. */
export function useOwnOnly() {
  const { user } = useAuth();
  return !user?.role.isSystem && !!user?.permissions.includes('records.own_only');
}

/** A shipment's own data (basic, containers, vessel and ETA): SCAN and TESTER on theirs only. */
export function useMayEdit(shipment: Pick<Shipment, 'createdBy'>) {
  const { user } = useAuth();
  const mine = useMayWorkOn(shipment);
  const ownOnly = useOwnOnly();
  return mine && (!ownOnly || shipment.createdBy.id === user?.id);
}
