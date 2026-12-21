import { useDocument, type DocType, type OtherMovement, type Transfer } from './api';
import { CollectionDrawer } from './AccountActionDrawers';
import type { Collection } from './account-api';
import type { FeeAdjustment, FeePayment } from './custody-api';
import { CustodyDrawer } from './CustodyDrawers';
import { ExpenseDrawer } from './ExpensesPage';
import { InvoiceDrawer } from './InvoiceDrawer';
import { FeeAdjustmentDrawer } from './LedgerDrawers';
import { ClearerPaymentDrawer } from './ClearerLedger';
import { SettlementDrawer } from './SettlementDrawer';
import { OtherDrawer, TransferDrawer } from './MovementDrawers';
import { InterestDrawer } from './AccountantForms';
import type { Advance, Expense, Salary } from './office-api';
import { AdvanceDrawer, SalaryDrawer } from './PayrollDrawers';
import { PartyMovementDrawer } from './PartyDrawers';
import { PartyBoxEntryDrawer } from './PartyBoxes';
import { AssetTxDrawer } from './AssetDrawers';
import type { AssetTx } from './assets-api';
import type { PartyBoxEntry, PartyMovement } from './parties-api';
import { CardPaymentDrawer } from './CardDrawers';
import { PermitCopyDrawer, ReleaseTipsDrawer } from './PermitDrawers';
import type { PermitCopy } from './permit-api';
import type { CardPayment } from './card-api';
import { ClaimDrawer, TransportPaymentDrawer } from '../transport/TransportDrawers';
import type { TransportClaim, TransportPayment } from '../transport/api';

export interface OpenDocument {
  type: DocType;
  id: number;
}

/**
 * Any financial document in its own drawer, loaded in full (with its approval trail).
 * Custodies and invoices load themselves.
 */
export function DocumentDrawers({ open, onClose }: { open: OpenDocument | null; onClose: () => void }) {
  // nothing open: no drawer is mounted, so none loads its lists (accounts, items ...)
  // for a user who may never open one
  if (!open) return null;
  return <OpenDrawers open={open} onClose={onClose} />;
}

function OpenDrawers({ open, onClose }: { open: OpenDocument; onClose: () => void }) {
  const selfLoading = open?.type === 'CUSTODY' || open?.type === 'INVOICE';
  const doc = useDocument<unknown>(open?.type ?? 'TRANSFER', selfLoading ? null : (open?.id ?? null)).data;
  const shown = (type: DocType) => (open?.type === type && doc ? doc : null);
  return (
    <>
      <TransferDrawer transfer={shown('TRANSFER') as Transfer | null} open={!!shown('TRANSFER')} onClose={onClose} />
      {/* a bank's interest (عائد دائن) has its own form */}
      <OtherDrawer movement={(shown('OTHER') as OtherMovement | null)?.kind === 'INTEREST' ? null : (shown('OTHER') as OtherMovement | null)} open={!!shown('OTHER') && (shown('OTHER') as OtherMovement).kind !== 'INTEREST'} onClose={onClose} />
      <InterestDrawer movement={shown('OTHER') as OtherMovement | null} open={!!shown('OTHER') && (shown('OTHER') as OtherMovement).kind === 'INTEREST'} onClose={onClose} />
      <SalaryDrawer salary={shown('SALARY') as Salary | null} open={!!shown('SALARY')} onClose={onClose} />
      <AdvanceDrawer advance={shown('ADVANCE') as Advance | null} open={!!shown('ADVANCE')} onClose={onClose} />
      <ExpenseDrawer expense={shown('EXPENSE') as Expense | null} open={!!shown('EXPENSE')} onClose={onClose} />
      <CustodyDrawer custodyId={open?.type === 'CUSTODY' ? open.id : null} onClose={onClose} />
      <ClearerPaymentDrawer payment={shown('FEE_PAYMENT') as FeePayment | null} open={!!shown('FEE_PAYMENT')} onClose={onClose} />
      <SettlementDrawer shipmentId={(shown('SETTLEMENT') as { shipmentId: number } | null)?.shipmentId ?? null} onClose={onClose} />
      <CollectionDrawer collection={shown('COLLECTION') as Collection | null} open={!!shown('COLLECTION')} onClose={onClose} />
      <InvoiceDrawer invoiceId={open?.type === 'INVOICE' ? open.id : null} onClose={onClose} />
      <PartyMovementDrawer movement={shown('PARTY') as PartyMovement | null} open={!!shown('PARTY')} onClose={onClose} />
      <PartyBoxEntryDrawer entry={shown('PARTY_BOX') as PartyBoxEntry | null} open={!!shown('PARTY_BOX')} onClose={onClose} />
      <CardPaymentDrawer payment={shown('CARD') as CardPayment | null} open={!!shown('CARD')} onClose={onClose} />
      <PermitCopyDrawer copy={(shown('PERMIT_COPY') as PermitCopy | null)?.kind === 'TIPS' ? null : (shown('PERMIT_COPY') as PermitCopy | null)} open={!!shown('PERMIT_COPY') && (shown('PERMIT_COPY') as PermitCopy).kind !== 'TIPS'} onClose={onClose} />
      {/* إكراميات الصرف are kept with the copies, with their own form */}
      <ReleaseTipsDrawer tips={(shown('PERMIT_COPY') as PermitCopy | null)?.kind === 'TIPS' ? (shown('PERMIT_COPY') as PermitCopy) : null} open={(shown('PERMIT_COPY') as PermitCopy | null)?.kind === 'TIPS'} onClose={onClose} />
      <ClaimDrawer claim={shown('TRANSPORT_CLAIM') as TransportClaim | null} open={!!shown('TRANSPORT_CLAIM')} onClose={onClose} />
      <TransportPaymentDrawer payment={shown('TRANSPORT') as TransportPayment | null} open={!!shown('TRANSPORT')} onClose={onClose} />
      <AssetTxDrawer tx={shown('ASSET') as AssetTx | null} open={!!shown('ASSET')} onClose={onClose} />
      <FeeAdjustmentDrawer adjustment={shown('FEE_ADJUSTMENT') as FeeAdjustment | null} open={!!shown('FEE_ADJUSTMENT')} onClose={onClose} />
    </>
  );
}
