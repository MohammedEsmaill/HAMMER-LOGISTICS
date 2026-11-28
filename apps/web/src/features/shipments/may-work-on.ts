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
