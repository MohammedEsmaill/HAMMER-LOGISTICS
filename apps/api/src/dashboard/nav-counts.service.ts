import { Injectable } from '@nestjs/common';
import { AuthUser, can } from '../auth/auth-user';
import { AcidsService } from '../nafeza/acids.service';
import { NafezaService } from '../nafeza/nafeza.service';
import { PrismaService } from '../prisma/prisma.service';
import { shipmentScope } from '../shipments/access-scope';
import { missingDocumentsWhere } from '../shipments/document-sections';
import { activeShipmentWhere } from '../shipments/stages';

/**
 * The numbers beside the sidebar's links: what waits for this user in their own
 * section. Each only for who may open the page it sits on.
 */
export interface NavCounts {
  /** the open shipments in the user's own scope (an operation employee's) */
  myShipments?: number;
  /** shipments whose papers are not complete */
  missingDocs?: number;
  /** the user's own custody requests still waiting (review or payment) */
  custodyRequests?: number;
  /** the Nafeza follow-ups late (a state over 3 days, an overdue hold) */
  nafezaLate?: number;
  /** the ACID numbers near their six months, or past them */
  acidsDue?: number;
}

@Injectable()
export class NavCountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nafeza: NafezaService,
    private readonly acids: AcidsService,
  ) {}

  async counts(actor: AuthUser): Promise<NavCounts> {
    const own =
      can(actor, 'shipments.view.own') && !can(actor, 'shipments.view.all');
    const out: NavCounts = {};
    await Promise.all([
      own &&
        this.prisma.shipment
          .count({
            where: { AND: [shipmentScope(actor), activeShipmentWhere()] },
          })
          .then((n) => (out.myShipments = n)),
      can(actor, 'shipments.documents.upload') &&
        (can(actor, 'shipments.view.all') || own) &&
        this.prisma.shipment
          .count({
            where: {
              AND: [
                shipmentScope(actor),
                activeShipmentWhere(),
                missingDocumentsWhere(),
              ],
            },
          })
          .then((n) => (out.missingDocs = n)),
      can(actor, 'custody.request') &&
        this.prisma.custodyRequest
          .count({
            where: {
              requestedById: actor.id,
              status: { in: ['PENDING', 'APPROVED'] },
            },
          })
          .then((n) => (out.custodyRequests = n)),
      can(actor, 'shipments.nafeza') &&
        this.nafeza
          .board(actor, {})
          .then((b) => (out.nafezaLate = b.counts.late)),
      can(actor, 'shipments.nafeza') &&
        this.acids
          .list({})
          .then((a) => (out.acidsDue = a.counts.NEAR + a.counts.EXTEND)),
    ]);
    return out;
  }
}
