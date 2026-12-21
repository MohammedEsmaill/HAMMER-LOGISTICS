import { Injectable } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ShipmentAccountService } from './shipment-account.service';
import { truckingDraft } from '../transport/trucking';

const ZERO = new Prisma.Decimal(0);
const CURRENCIES: Currency[] = ['EGP', 'USD'];
const fixed = (d: Prisma.Decimal) => d.toFixed(2);

/**
 * One shipment's profit, per currency: what the client is billed (the statement and
 * the clearance invoice, before VAT) against what it cost (the custodies' spending
 * with their bank charges, and the clearer's fee with its payments' bank charges).
 *
 * While the shipment account is open the figures are an estimate: the draft statement
 * and the client's clearance price; an open custody counts only once it is settled.
 * Once it is finished they come from the invoices.
 */
@Injectable()
export class ShipmentProfitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: ShipmentAccountService,
  ) {}

  async get(shipmentId: number) {
    const acc = await this.accounts.get(shipmentId);
    const [custodies, settlement, cards, trucking, copies, claims] =
      await Promise.all([
        this.prisma.custody.findMany({
          // a rejected custody was reversed: no money left the box
          where: { shipmentId, approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
          select: {
            custodyNo: true,
            status: true,
            currency: true,
            amount: true,
            spentAmount: true,
            bankCharges: true,
            settlementId: true,
          },
          orderBy: { id: 'asc' },
        }),
        // the clearer's settlement: his cash receipts (the client's to pay back) and his fee (ours)
        this.prisma.clearerSettlement.findUnique({
          where: { shipmentId },
          select: { status: true, fee: true, cashTotal: true },
        }),
        // the receipts paid with the visa card, with its commission (EGP)
        this.prisma.cardPayment.findMany({
          where: {
            shipmentId,
            voidedAt: null,
            approvalStatus: { not: 'CANCELLED' },
          },
          select: { amount: true, commission: true },
        }),
        // what the transport suppliers billed, and the price before the invoice
        truckingDraft(this.prisma, shipmentId),
        // نسخة السماح: the copy (billed) and its tip (ours), paid by the clearer
        this.prisma.permitCopy.findMany({
          where: { shipmentId, approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
          select: { amount: true, tip: true },
        }),
        // the transport suppliers' بياتات and receipts: spent, billed on the statement
        this.prisma.transportClaim.findMany({
          where: { shipmentId, approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
          select: { demurrage: true, itemsTotal: true },
        }),
      ]);

    const final = acc.account.status === 'FINISHED';
    const live = acc.invoices.filter((i) => !i.voidedAt);
    const sum = (xs: Prisma.Decimal[]) => xs.reduce((t, x) => t.plus(x), ZERO);

    const currencies = CURRENCIES.map((currency) => {
      // issued: what the invoices carry, our own price lines (CLEARANCE, TRUCKING) apart
      // from the expenses billed back, before VAT (the tax is the government's)
      // a فاتورة إضافية is apart: the shipment's own invoices may not be issued yet
      const issued = live.filter(
        (i) => i.currency === currency && i.type !== 'EXTRA',
      );
      const extras = sum(
        live
          .filter((i) => i.currency === currency && i.type === 'EXTRA')
          .map((i) => new Prisma.Decimal(i.subtotal)),
      );
      const pricing = acc.draft[currency].pricing;
      const own = (key: 'CLEARANCE' | 'TRUCKING') =>
        issued.length
          ? sum(
              issued.flatMap((i) =>
                i.lines
                  .filter((l) => l.revenue === key)
                  .map((l) => new Prisma.Decimal(l.total)),
              ),
            )
          : // before issuing: the price lines on the statement
            sum(
              pricing
                .filter((p) => (key === 'TRUCKING') === (p.key === 'TRUCKING'))
                .map((p) => p.amount),
            );
      // its lines are our own price, as the CLEARANCE invoice's
      const clearance = own('CLEARANCE').plus(extras);
      const truckingRevenue = own('TRUCKING');
      const statement = issued.length
        ? sum(issued.map((i) => new Prisma.Decimal(i.subtotal)))
            .minus(clearance.minus(extras))
            .minus(truckingRevenue)
        : acc.draft[currency].total;
      // the freight without its VAT; the بياتات and receipts are billed on the statement
      const transportCost = currency === 'EGP' ? trucking.cost : ZERO;

      const mine = custodies.filter((c) => c.currency === currency);
      const settled = mine.filter((c) => c.status === 'SETTLED');
      const open = mine.filter((c) => c.status === 'OPEN');
      const card =
        currency === 'EGP'
          ? sum(cards.map((c) => c.amount.plus(c.commission)))
              .plus(sum(copies.map((c) => c.amount.plus(c.tip))))
              .plus(sum(claims.map((c) => c.demurrage.plus(c.itemsTotal))))
          : ZERO;
      const saved =
        currency === 'EGP' && settlement?.status === 'SAVED'
          ? settlement
          : null;
      const spent = sum(
        settled.filter((c) => !c.settlementId).map((c) => c.spentAmount),
      )
        .plus(saved?.cashTotal ?? ZERO)
        .plus(card);
      const openAmount = sum(open.map((c) => c.amount));
      const bankCharges = sum(mine.map((c) => c.bankCharges));
      const clearerFee = saved?.fee ?? ZERO;

      const revenue = statement.plus(clearance).plus(truckingRevenue);
      // an open custody is left out until it is settled: its spending is not on the
      // client's statement yet, so counting it would show a loss that is not there
      const expenses = spent.plus(bankCharges);
      const cost = expenses.plus(clearerFee).plus(transportCost);
      const net = revenue.minus(cost);
      const totals = acc.totals.find((t) => t.currency === currency)!;
      return {
        currency,
        revenue: {
          statement: fixed(statement),
          clearance: fixed(clearance),
          trucking: fixed(truckingRevenue),
          total: fixed(revenue),
        },
        cost: {
          spent: fixed(spent),
          openCustodies: fixed(openAmount),
          bankCharges: fixed(bankCharges),
          clearerFee: fixed(clearerFee),
          // in what was spent: إكراميات and copy tips, not billed to the client
          tips: fixed(acc.draft[currency].tips),
          transport: fixed(transportCost),
          total: fixed(cost),
        },
        // where the profit comes from: the expenses billed above their cost, and the
        // clearance price above the clearer's fee
        expenseProfit: fixed(statement.minus(expenses)),
        clearanceProfit: fixed(clearance.minus(clearerFee)),
        truckingProfit: fixed(truckingRevenue.minus(transportCost)),
        net: fixed(net),
        margin: revenue.isZero()
          ? null
          : net.dividedBy(revenue).times(100).toDecimalPlaces(1).toNumber(),
        custodies: settled.map((c) => c.custodyNo),
        billed: fixed(new Prisma.Decimal(totals.billed)),
        collected: fixed(new Prisma.Decimal(totals.collected)),
        outstanding: fixed(new Prisma.Decimal(totals.outstanding)),
        // nothing at all in this currency: the screen leaves it out
        empty: revenue.isZero() && cost.isZero(),
      };
    });

    const notes: string[] = [];
    if (acc.openCustodies.length)
      notes.push(
        `${acc.openCustodies.join('، ')} ما زالت مفتوحة وغير داخلة في الحساب حتى تُصفّى`,
      );
    if (acc.settlement?.status !== 'SAVED')
      notes.push(
        'لم تُصفَّ الشحنة بعد: ستدخل فئة المستخلص ومصاريفه مع التصفية',
      );
    if (!final)
      notes.push(
        `فاتورة التخليص محسوبة من سعر العميل (${acc.clearanceQuote.containers} حاوية)`,
      );

    return {
      shipment: acc.shipment,
      status: final ? 'FINAL' : 'ESTIMATE',
      clearer: acc.settlement?.clearer.fullName ?? null,
      currencies,
      notes,
    };
  }
}
