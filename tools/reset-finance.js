// HAMMER LINE: starts the finance again from the accounts' first opening balances (Dec 2026).
// Deletes every financial operation: the journals and their days, custodies and shipping-line
// transfers, clearer settlements, fees and their payments, visa receipts, permit copies, every
// issued invoice and client collection, the statement changes, transport suppliers' invoices
// and payments, internal accounts' movements, transfers, other movements and bank interest,
// salaries, advances, general expenses, bank reconciliations and closed months. Every cash
// box, bank and card goes back to its opening balance (which can then be changed), every
// shipment account is open again, and the documents' numbers start again.
// Kept: the master data (clients, factories, clearers, employees, users, accounts, agencies,
// parties, prices…), the shipments with their documents and trips, the audit log, and the
// fixed assets registered as existing (a bought one goes with its purchase).
// Run through reset-finance.bat (a backup first). All or nothing.
const fs = require('fs');
const path = require('path');
const api = path.join(__dirname, '..', 'apps', 'api');
if (!process.env.DATABASE_URL) {
  const env = fs.readFileSync(path.join(api, '.env'), 'utf8');
  const url = /^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m.exec(env);
  if (!url) throw new Error('DATABASE_URL is not in apps\\api\\.env');
  process.env.DATABASE_URL = url[1];
}
const { PrismaClient } = require(path.join(api, 'node_modules', '@prisma', 'client'));
const prisma = new PrismaClient();

(async () => {
  await prisma.$transaction(
    async (tx) => {
      const run = (sql) => tx.$executeRawUnsafe(sql);
      const counts = {};
      const del = async (label, table, where = '') => {
        const n = await run(`DELETE FROM "${table}" ${where}`);
        if (n) counts[label] = n;
      };

      // the ledger first: it points at every document (append-only, but for this reset)
      await run(`ALTER TABLE "money_movements" DISABLE TRIGGER "money_movements_append_only"`);
      await run(`UPDATE "money_movements" SET "reversal_of_id" = NULL WHERE "reversal_of_id" IS NOT NULL`);
      await del('money movements', 'money_movements');
      await run(`ALTER TABLE "money_movements" ENABLE TRIGGER "money_movements_append_only"`);

      await del('bank reconciliation lines', 'bank_reconciliation_items');
      await del('bank reconciliations', 'bank_reconciliations');
      await del('closed months', 'fiscal_months');
      await del('journal day balances', 'journal_day_accounts');
      await del('journal days', 'journal_days');
      await del('finance attachments', 'finance_attachments');

      // invoices, collections and the client statement's changes
      await del('invoice lines', 'invoice_lines');
      await del('invoices', 'invoices');
      await del('collections', 'collections');
      await del('statement changes', 'statement_overrides');
      await del('statement exclusions', 'statement_exclusions');
      await del('statement extra lines', 'statement_extra_lines');

      // clearers: fees, custodies, settlements, visa receipts, permit copies
      await del('fee offsets', 'clearer_fee_offsets');
      await del('fee payments', 'clearer_fee_payments');
      await del('fee adjustments', 'clearer_fee_adjustments');
      await del('clearer fees', 'clearer_fees');
      await del('visa receipts', 'card_payments');
      await del('permit copies', 'permit_copies');
      await del('custody lines', 'custody_items');
      await del('custodies and shipping-line transfers', 'custodies');
      await del('clearer settlements', 'clearer_settlements');

      // transport suppliers
      await del('transport invoice lines', 'transport_claim_items');
      await del('transport invoices', 'transport_claims');
      await del('transport payments', 'transport_payments');

      // the rest of the journal
      await del('internal accounts movements', 'party_movements');
      await del('transfers', 'transfers');
      await del('other movements and bank interest', 'other_movements');
      await del('salaries', 'salary_payments');
      await del('advances', 'employee_advances');
      await del('general expenses', 'general_expenses');

      // fixed assets: a bought one goes with its purchase; an existing one stays, not sold
      await del('asset purchases and sales', 'asset_transactions', `WHERE "kind" IN ('PURCHASE','SALE')`);
      await del('asset scrapping of bought assets', 'asset_transactions',
        `WHERE "asset_id" IN (SELECT "id" FROM "fixed_assets" WHERE "acquisition" = 'PURCHASED')`);
      await del('bought fixed assets', 'fixed_assets', `WHERE "acquisition" = 'PURCHASED'`);
      await run(`UPDATE "fixed_assets" SET "status" = 'ACTIVE', "disposed_on" = NULL
                  WHERE "status" = 'SOLD'`);

      // every account at its opening balance, every shipment account open
      counts['accounts back to their opening balance'] = await run(
        `UPDATE "money_accounts" SET "balance" = "opening_balance" WHERE "balance" <> "opening_balance"`);
      counts['shipment accounts opened'] = await run(
        `UPDATE "shipment_accounts" SET "status" = 'OPEN', "payment_status" = 'UNPAID', "finished_at" = NULL,
                "finished_by" = NULL, "no_settlement" = false, "version" = "version" + 1`);
      await del('custody alerts', 'inbox_items', `WHERE "kind" = 'CUSTODY_OPEN'`);
      // the finance documents' numbers start again; the shipments' and assets' do not
      await del('document counters', 'sequences',
        `WHERE "key" IN ('clearance_no','trucking_no') OR "key" LIKE 'custody_no:%'
            OR "key" LIKE 'transfer_no:%' OR "key" LIKE 'settlement_no:%'`);

      await tx.auditLog.create({
        data: { action: 'RESET', entity: 'finance', entityId: '-', after: { ...counts, by: 'tools/reset-finance' } },
      });
      console.log('Done: the finance starts again from the opening balances.');
      for (const [k, v] of Object.entries(counts)) console.log(`  ${k}: ${v}`);
    },
    { timeout: 300000 },
  );
})()
  .catch((e) => {
    console.error('Stopped, nothing was changed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
