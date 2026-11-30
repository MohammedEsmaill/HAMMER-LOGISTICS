-- the approval screen shows who each document is with (client, supplier, clearer, employee ...) and its file
CREATE OR REPLACE VIEW "financial_operations_v" AS
  SELECT 'TRANSFER'::text AS "type", t."id", t."currency"::text AS "currency", t."amount",
         t."transfer_date" AS "operation_date", t."approval_status"::text AS "approval_status",
         t."created_by", t."created_at", t."version", t."rejection_reason",
         (SELECT fa."name" || ' ← ' || ta."name" FROM "money_accounts" fa, "money_accounts" ta
           WHERE fa."id" = t."from_account_id" AND ta."id" = t."to_account_id")::text AS "party",
         NULL::text AS "file_no"
    FROM "transfers" t
  UNION ALL
  SELECT 'OTHER', o."id", a."currency"::text, o."amount", o."movement_date", o."approval_status"::text,
         o."created_by", o."created_at", o."version", o."rejection_reason",
         a."name", NULL
    FROM "other_movements" o JOIN "money_accounts" a ON a."id" = o."account_id"
  UNION ALL
  SELECT 'SALARY', s."id", s."currency"::text, s."net", s."payment_date", s."approval_status"::text,
         s."created_by", s."created_at", s."version", s."rejection_reason",
         (SELECT e."full_name" FROM "employees" e WHERE e."id" = s."employee_id"), NULL
    FROM "salary_payments" s
  UNION ALL
  SELECT 'ADVANCE', v."id", v."currency"::text, v."amount", v."advance_date", v."approval_status"::text,
         v."created_by", v."created_at", v."version", v."rejection_reason",
         (SELECT e."full_name" FROM "employees" e WHERE e."id" = v."employee_id"), NULL
    FROM "employee_advances" v
  UNION ALL
  SELECT 'EXPENSE', e."id", e."currency"::text, e."amount", e."expense_date", e."approval_status"::text,
         e."created_by", e."created_at", e."version", e."rejection_reason",
         e."payee", NULL
    FROM "general_expenses" e
  UNION ALL
  SELECT 'CUSTODY', c."id", c."currency"::text, c."spent_amount", c."settlement_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         COALESCE((SELECT e."full_name" FROM "employees" e WHERE e."id" = c."agent_employee_id"),
                  (SELECT cl."full_name" FROM "clearers" cl WHERE cl."id" = c."clearer_id"),
                  (SELECT b."name" FROM "beneficiaries" b WHERE b."id" = c."beneficiary_id"),
                  CASE c."holder_type"::text WHEN 'WAY_OUT' THEN 'إيداع دولاري' WHEN 'BANK_TRANSFER' THEN 'تحويل بنكي' END),
         (SELECT s."file_no" FROM "shipments" s WHERE s."id" = c."shipment_id")
    FROM "custodies" c WHERE c."status" = 'SETTLED'
  UNION ALL
  SELECT 'FEE_ADJUSTMENT', a."id", 'EGP', abs(a."amount")::numeric(14,2), a."adjustment_date", a."approval_status"::text,
         a."created_by", a."created_at", a."version", a."rejection_reason",
         cl."full_name", s."file_no"
    FROM "clearer_fee_adjustments" a
    JOIN "clearer_fees" f ON f."id" = a."fee_id"
    JOIN "clearers" cl ON cl."id" = f."clearer_id"
    JOIN "shipments" s ON s."id" = f."shipment_id"
  UNION ALL
  SELECT 'FEE_PAYMENT', p."id", p."currency"::text, p."amount", p."payment_date", p."approval_status"::text,
         p."created_by", p."created_at", p."version", p."rejection_reason",
         cl."full_name", s."file_no"
    FROM "clearer_fee_payments" p
    JOIN "clearer_fees" f ON f."id" = p."fee_id"
    JOIN "clearers" cl ON cl."id" = f."clearer_id"
    JOIN "shipments" s ON s."id" = f."shipment_id"
  UNION ALL
  SELECT 'INVOICE', i."id", i."currency"::text, i."total", i."invoice_date", i."approval_status"::text,
         i."created_by", i."created_at", i."version", i."rejection_reason",
         k."name", s."file_no"
    FROM "invoices" i
    JOIN "shipments" s ON s."id" = i."shipment_id"
    JOIN "clients" k ON k."id" = s."client_id"
   WHERE i."voided_at" IS NULL
  UNION ALL
  SELECT 'COLLECTION', c."id", c."currency"::text, c."amount", c."collection_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         k."name", (SELECT s."file_no" FROM "shipments" s WHERE s."id" = c."shipment_id")
    FROM "collections" c JOIN "clients" k ON k."id" = c."client_id"
  UNION ALL
  SELECT 'PARTY', p."id", p."currency"::text, p."amount", p."movement_date", p."approval_status"::text,
         p."created_by", p."created_at", p."version", p."rejection_reason",
         ip."name", NULL
    FROM "party_movements" p JOIN "internal_parties" ip ON ip."id" = p."party_id"
  UNION ALL
  SELECT 'ASSET', t."id", 'EGP', t."amount", t."tx_date", t."approval_status"::text,
         t."created_by", t."created_at", t."version", t."rejection_reason",
         concat_ws(' · ', fa."name", t."party"), NULL
    FROM "asset_transactions" t JOIN "fixed_assets" fa ON fa."id" = t."asset_id"
  UNION ALL
  SELECT 'CARD', c."id", 'EGP', (c."amount" + c."commission")::numeric(14,2), c."payment_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         cl."full_name", s."file_no"
    FROM "card_payments" c
    JOIN "clearers" cl ON cl."id" = c."clearer_id"
    JOIN "shipments" s ON s."id" = c."shipment_id"
  UNION ALL
  SELECT 'TRANSPORT_CLAIM', c."id", 'EGP', (c."amount" + c."demurrage")::numeric(14,2), c."invoice_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         ts."name", s."file_no"
    FROM "transport_claims" c
    JOIN "transport_suppliers" ts ON ts."id" = c."supplier_id"
    JOIN "shipments" s ON s."id" = c."shipment_id"
  UNION ALL
  SELECT 'TRANSPORT', p."id", a."currency"::text, p."amount", p."payment_date", p."approval_status"::text,
         p."created_by", p."created_at", p."version", p."rejection_reason",
         ts."name", NULL
    FROM "transport_payments" p
    JOIN "money_accounts" a ON a."id" = p."account_id"
    JOIN "transport_suppliers" ts ON ts."id" = p."supplier_id";
