-- HAMMER LINE: starts the work data over. Kept: the users (with their roles), the
-- employees, the clients with their factories and papers, the clearers, the internal
-- parties, the cash boxes and bank accounts (their balances back to zero), the lists
-- (ports, lines, items, prices), the settings, the attendance and the audit log.
-- Gone: the shipments, every financial operation, the journal, the invoices and
-- accounts, the fixed assets, the reconciliations and month closings, the
-- notifications; the file, custody, invoice and asset numbers start from 1 again.
-- Run through reset-data.bat (it takes a backup first).
\set ON_ERROR_STOP on
BEGIN;

TRUNCATE
  "asset_transactions", "bank_reconciliation_items", "bank_reconciliations", "bill_numbers",
  "clearer_fee_adjustments", "clearer_fee_offsets", "clearer_fee_payments", "clearer_fees",
  "collections", "custodies", "custody_items", "employee_advances", "fiscal_months",
  "fixed_assets", "general_expenses", "inbox_items", "invoice_lines", "invoices",
  "journal_day_accounts", "journal_days", "money_movements", "notifications",
  "other_movements", "party_movements", "salary_payments", "sequences",
  "shipment_accounts", "shipment_containers", "shipment_documents", "shipments",
  "statement_extra_lines", "statement_overrides", "transfers"
  RESTART IDENTITY;

-- the shipping agencies and other payees: only the clearers' and the parties' accounts stay
DELETE FROM "beneficiaries" WHERE "kind"::text NOT IN ('CLEARER', 'PARTY');

UPDATE "money_accounts" SET "balance" = 0, "opening_balance" = 0;

INSERT INTO "audit_logs" ("user_id", "action", "entity", "entity_id", "after", "created_at")
VALUES (NULL, 'RESET_DATA', 'system', 'all',
        '{"kept": "users, employees, clients, clearers, internal parties, accounts at zero, lists"}', now());

SELECT (SELECT count(*) FROM "shipments") AS shipments,
       (SELECT count(*) FROM "money_movements") AS movements,
       (SELECT count(*) FROM "clients") AS clients,
       (SELECT count(*) FROM "employees") AS employees,
       (SELECT count(*) FROM "users") AS users,
       (SELECT coalesce(sum("balance"), 0) FROM "money_accounts") AS balances;
COMMIT;
