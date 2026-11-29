-- TESTER: for the staff trying the system out: everything, but not the master data or
-- the system's own settings, and it edits only what its user recorded.
INSERT INTO "roles" ("name", "description", "permissions", "is_system", "updated_at") VALUES (
  'TESTER',
  'تجربة السيستم: كل حاجة ماعدا البيانات الأساسية والإعدادات، وبيعدّل اللي سجّله بس',
  ARRAY['employees.salary.view', 'clients.view', 'shipments.view.all', 'shipments.create', 'shipments.basic.update', 'shipments.operation.update', 'shipments.customs.update', 'shipments.stage.operation', 'shipments.stage.customs', 'shipments.documents.upload', 'shipments.documents.delete', 'audit.view', 'documents.view.all', 'finance.balances.view', 'finance.movements.create', 'finance.review', 'finance.manager_approve', 'finance.approve', 'finance.payroll.manage', 'finance.expenses.manage', 'finance.expenses.report', 'finance.custody.manage', 'finance.custody.settle', 'finance.fees.pay', 'finance.ledgers.view', 'finance.shipment-account.view', 'finance.statement.manage', 'finance.collections.manage', 'finance.client-ledger.view', 'finance.profit.view', 'finance.journal.view', 'finance.gl.view', 'finance.bank.reconcile', 'assets.transact', 'finance.bank.record', 'finance.parties.view', 'finance.parties.record', 'records.own_only']::text[],
  false,
  now()
) ON CONFLICT ("name") DO NOTHING;
