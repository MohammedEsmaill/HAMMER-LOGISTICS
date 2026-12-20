import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser, can } from '../auth/auth-user';
import { reviewerClientWhere } from '../clients/operation-team';

/**
 * Row-level isolation: the shipments a user may see. Applied in every query, so a
 * shipment outside the scope reads as "not found" even when asked for by id.
 */
export function shipmentScope(user: AuthUser): Prisma.ShipmentWhereInput {
  if (can(user, 'shipments.view.all')) return {};
  if (can(user, 'shipments.view.own')) {
    if (user.accountType === 'CLEARER' && user.clearerId) {
      // his shipments from their certificate number (or once he holds a custody on one),
      // never a special-case client's (H.E: it settles with its clearer outside)
      const clearerId = user.clearerId;
      return {
        clearerId,
        client: { specialCase: false },
        OR: [
          { certificateNo: { not: null } },
          {
            custodies: {
              some: { clearerId, holderType: 'CLEARER', cancelledAt: null },
            },
          },
        ],
      };
    }
    if (user.accountType === 'EMPLOYEE' && user.employeeId) {
      // their own shipments, those of the clients they review, and (an agent) those
      // they hold a custody on
      const id = user.employeeId;
      return {
        OR: [
          { operationEmployeeId: id },
          { custodies: { some: { agentEmployeeId: id } } },
          { direction: 'IMPORT', client: reviewerClientWhere(id, 'IMPORT') },
          { direction: 'EXPORT', client: reviewerClientWhere(id, 'EXPORT') },
        ],
      };
    }
  }
  throw new ForbiddenException('ليس لديك صلاحية لعرض الشحنات');
}

/** The SCAN role: it sees every shipment, and works on the ones it registered only. */
export const SCAN_ROLE = 'SCAN';

/** A user whose every role is SCAN (another role beside it brings that role's reach). */
export const isScanOnly = (user: AuthUser) =>
  !user.role.isSystem &&
  user.roles.length > 0 &&
  user.roles.every((r) => r === SCAN_ROLE);

/**
 * A role that edits only what its user recorded (the TESTER role): a restriction, so the
 * CEO (who "has" every permission) is never held by it.
 */
export const isOwnOnly = (user: AuthUser) =>
  !user.role.isSystem && user.permissions.has('records.own_only');

/** A shipment's own data (basic, containers, vessel and ETA): SCAN and own-only users on theirs only. */
export function assertMayEdit(
  user: AuthUser,
  shipment: { createdById: number },
) {
  assertMayWorkOn(user, shipment);
  if (isOwnOnly(user) && shipment.createdById !== user.id) {
    throw new ForbiddenException(
      'لم تقم بتسجيل هذه الشحنة: لا يمكنك تعديل بياناتها',
    );
  }
}

/**
 * Editing a shipment, its customs tab, its inspections or its stage: SCAN alone does
 * it on the shipments it registered (the clients marked for it); the others are for
 * the operation team, the customs desk and the managers.
 */
export function assertMayWorkOn(
  user: AuthUser,
  shipment: { createdById: number },
) {
  if (isScanOnly(user) && shipment.createdById !== user.id) {
    throw new ForbiddenException(
      'لم تقم بتسجيل هذه الشحنة: تعديلها من اختصاص الأوبريشن',
    );
  }
}
