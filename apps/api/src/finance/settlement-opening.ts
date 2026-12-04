import { Direction, Prisma, ShipmentMode, ShipmentStage } from '@prisma/client';
import {
  finalStage,
  shipmentKind,
  STAGE_FLOWS,
  type ShipmentKind,
} from '../shipments/stages';

/**
 * The clearer's custody settlement (تصفية العهدة) opens by itself: an import once its
 * permit is drawn (DO_COLLECTED), an import with no such stage (free zone) and every
 * export from registration. It stays open until the accountant closes (saves) it.
 */
export const OPENING_STAGE = 'DO_COLLECTED' as const;

const indexOf = (kind: ShipmentKind, stage: ShipmentStage) =>
  STAGE_FLOWS[kind].findIndex((s) => s.stage === stage);

export function settlementOpen(
  direction: Direction,
  mode: ShipmentMode,
  stage: ShipmentStage,
): boolean {
  const kind = shipmentKind(direction, mode);
  const at = indexOf(kind, OPENING_STAGE);
  return at < 0 || indexOf(kind, stage) >= at;
}

/** When it opened: the day the permit was drawn, or the shipment's registration. */
export function settlementOpenedAt(
  direction: Direction,
  mode: ShipmentMode,
  stage: ShipmentStage,
  history: Prisma.JsonValue,
  createdAt: Date,
): Date | null {
  if (!settlementOpen(direction, mode, stage)) return null;
  const kind = shipmentKind(direction, mode);
  if (indexOf(kind, OPENING_STAGE) < 0) return createdAt;
  const entries = Array.isArray(history)
    ? (history as { to?: string; at?: string }[])
    : [];
  const hit = entries.filter((e) => e?.to === OPENING_STAGE).at(-1);
  return hit?.at ? new Date(hit.at) : createdAt;
}

/** The shipments of a phase: under operation, released (waiting for invoices). */
export function phaseWhere(released: boolean): Prisma.ShipmentWhereInput {
  const finals = (Object.keys(STAGE_FLOWS) as ShipmentKind[]).map((kind) => {
    const [direction, ...mode] = kind.split('_');
    return {
      direction: direction as Direction,
      mode: mode.join('_') as ShipmentMode,
      currentStage: finalStage(kind),
    };
  });
  return released ? { OR: finals } : { NOT: { OR: finals } };
}
