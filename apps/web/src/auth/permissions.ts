/**
 * Mirror of the API's permission catalog (apps/api/src/auth/permissions.ts). The UI
 * uses it only to hide what the user cannot do; the API checks every request anyway.
 */
export type Permission =
  | 'roles.manage'
  | 'users.manage'
  | 'users.signatures'
  | 'employees.manage'
  | 'employees.salary.view'
  | 'clearers.manage'
  | 'clients.view'
  | 'clients.manage'
  | 'lookups.add'
  | 'lookups.manage'
  | 'shipments.view.all'
  | 'shipments.view.own'
  | 'shipments.create'
  | 'shipments.basic.update'
  | 'shipments.operation.update'
  | 'shipments.customs.update'
  | 'shipments.nafeza'
  | 'shipments.notes'
  | 'shipments.stage.operation'
  | 'shipments.stage.customs'
  | 'shipments.reassign'
  | 'shipments.documents.upload'
  | 'shipments.documents.delete'
  | 'shipments.invoices.view'
  | 'clients.portal.manage'
  | 'audit.view'
  | 'audit.history'
  | 'users.attendance'
  | 'documents.view.all'
  | 'documents.view.own'
  | 'documents.manage'
  | 'finance.accounts.manage'
  | 'finance.balances.view'
  | 'finance.movements.create'
  | 'finance.review'
  | 'finance.manager_approve'
  | 'finance.approve'
  | 'finance.approved.edit'
  | 'finance.edit.approved'
  | 'finance.collections.bounce'
  | 'finance.settlement.unsettle'
  | 'shipments.client.move'
  | 'finance.special.clients'
  | 'finance.special.approve'
  | 'finance.edit.closed-day'
  | 'finance.edit.closed-month'
  | 'finance.invoices.edit'
  | 'shipments.edit.invoiced'
  | 'finance.cancel'
  | 'finance.cancel.request'
  | 'finance.payroll.manage'
  | 'finance.expenses.manage'
  | 'finance.expenses.report'
  | 'finance.custody.manage'
  | 'custody.request'
  | 'finance.custody.settle'
  | 'finance.fees.pay'
  | 'finance.fees.adjust'
  | 'finance.ledgers.view'
  | 'finance.ledger.own'
  | 'finance.shipment-account.view'
  | 'finance.statement.manage'
  | 'finance.collections.manage'
  | 'finance.collections.deposit'
  | 'finance.einvoice.submit'
  | 'finance.client-ledger.view'
  | 'finance.journal.view'
  | 'finance.prices.manage'
  | 'finance.bank.record'
  | 'finance.parties.view'
  | 'finance.profit.view'
  | 'finance.gl.view'
  | 'finance.months.close'
  | 'finance.bank.reconcile'
  | 'assets.manage'
  | 'assets.transact'
  | 'finance.parties.record'
  | 'finance.parties.manage'
  | 'settings.manage'
  | 'settings.issuers'
  | 'notifications.manage'
  | 'backups.manage'
  /** a restriction: edits only what the user recorded (the TESTER role) */
  | 'records.own_only';

export interface Profile {
  id: number;
  email: string;
  name: string;
  accountType: 'EMPLOYEE' | 'CLEARER' | 'CLIENT';
  /** isSystem: the CEO */
  role: { id: number; name: string; isSystem?: boolean };
  /** Every role's name: the main one first, then the extra ones. */
  roles: string[];
  permissions: Permission[];
  /** a client's account on the client portal: its client */
  client?: { id: number; name: string } | null;
  /** given a temporary password: changes it before anything else */
  mustChangePassword?: boolean;
}
