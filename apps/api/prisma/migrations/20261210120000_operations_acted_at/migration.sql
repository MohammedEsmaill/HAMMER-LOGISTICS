-- every operation with the time of its last step (recorded, reviewed, approved or rejected):
-- the approval lists show the latest first
CREATE OR REPLACE VIEW "financial_operations_v" AS
  SELECT 'TRANSFER'::text AS "type", t."id", t."currency"::text AS "currency", t."amount",
         t."transfer_date" AS "operation_date", t."approval_status"::text AS "approval_status",
         t."created_by", t."created_at", t."version", t."rejection_reason",
         (SELECT fa."name" || ' ← ' || ta."name" FROM "money_accounts" fa, "money_accounts" ta
           WHERE fa."id" = t."from_account_id" AND ta."id" = t."to_account_id")::text AS "party",
         NULL::text AS "file_no",
         GREATEST(t."created_at", t."reviewed_at", t."manager_at", t."approved_at", t."rejected_at") AS "acted_at"
    FROM "transfers" t
  UNION ALL
  SELECT 'OTHER', o."id", a."currency"::text, o."amount", o."movement_date", o."approval_status"::text,
         o."created_by", o."created_at", o."version", o."rejection_reason",
         a."name", NULL,
         GREATEST(o."created_at", o."reviewed_at", o."manager_at", o."approved_at", o."rejected_at") AS "acted_at"
    FROM "other_movements" o JOIN "money_accounts" a ON a."id" = o."account_id"
  UNION ALL
  SELECT 'SALARY', s."id", s."currency"::text, s."net", s."payment_date", s."approval_status"::text,
         s."created_by", s."created_at", s."version", s."rejection_reason",
         (SELECT e."full_name" FROM "employees" e WHERE e."id" = s."employee_id"), NULL,
         GREATEST(s."created_at", s."reviewed_at", s."manager_at", s."approved_at", s."rejected_at") AS "acted_at"
    FROM "salary_payments" s
  UNION ALL
  SELECT 'ADVANCE', v."id", v."currency"::text, v."amount", v."advance_date", v."approval_status"::text,
         v."created_by", v."created_at", v."version", v."rejection_reason",
         (SELECT e."full_name" FROM "employees" e WHERE e."id" = v."employee_id"), NULL,
         GREATEST(v."created_at", v."reviewed_at", v."manager_at", v."approved_at", v."rejected_at") AS "acted_at"
    FROM "employee_advances" v
  UNION ALL
  SELECT 'EXPENSE', e."id", e."currency"::text, e."amount", e."expense_date", e."approval_status"::text,
         e."created_by", e."created_at", e."version", e."rejection_reason",
         e."payee", NULL,
         GREATEST(e."created_at", e."reviewed_at", e."manager_at", e."approved_at", e."rejected_at") AS "acted_at"
    FROM "general_expenses" e
  UNION ALL
  SELECT 'CUSTODY', c."id", c."currency"::text, c."spent_amount", c."settlement_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         COALESCE((SELECT e."full_name" FROM "employees" e WHERE e."id" = c."agent_employee_id"),
                  (SELECT cl."full_name" FROM "clearers" cl WHERE cl."id" = c."clearer_id"),
                  (SELECT b."name" FROM "beneficiaries" b WHERE b."id" = c."beneficiary_id"),
                  CASE c."holder_type"::text WHEN 'WAY_OUT' THEN 'إيداع دولاري' WHEN 'BANK_TRANSFER' THEN 'تحويل بنكي' END),
         (SELECT s."file_no" FROM "shipments" s WHERE s."id" = c."shipment_id"),
         GREATEST(c."created_at", c."reviewed_at", c."manager_at", c."approved_at", c."rejected_at") AS "acted_at"
    FROM "custodies" c WHERE c."status" = 'SETTLED' AND c."holder_type" <> 'CLEARER'
  UNION ALL -- a clearer's custody is approved when given; the shipment's settlement on its own
  SELECT 'CUSTODY', c."id", c."currency"::text, c."amount", c."issue_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         (SELECT cl."full_name" FROM "clearers" cl WHERE cl."id" = c."clearer_id"),
         (SELECT s."file_no" FROM "shipments" s WHERE s."id" = c."shipment_id"),
         GREATEST(c."created_at", c."reviewed_at", c."manager_at", c."approved_at", c."rejected_at") AS "acted_at"
    FROM "custodies" c WHERE c."holder_type" = 'CLEARER' AND c."cancelled_at" IS NULL
  UNION ALL
  SELECT 'SETTLEMENT', t."id", 'EGP', (t."fee" + t."cash_total")::numeric(14,2), t."settlement_date", t."approval_status"::text,
         t."created_by", t."created_at", t."version", t."rejection_reason",
         cl."full_name", s."file_no",
         GREATEST(t."created_at", t."reviewed_at", t."manager_at", t."approved_at", t."rejected_at") AS "acted_at"
    FROM "clearer_settlements" t
    JOIN "clearers" cl ON cl."id" = t."clearer_id"
    JOIN "shipments" s ON s."id" = t."shipment_id"
   WHERE t."status" = 'SAVED'
  UNION ALL
  SELECT 'FEE_ADJUSTMENT', a."id", 'EGP', abs(a."amount")::numeric(14,2), a."adjustment_date", a."approval_status"::text,
         a."created_by", a."created_at", a."version", a."rejection_reason",
         cl."full_name", s."file_no",
         GREATEST(a."created_at", a."reviewed_at", a."manager_at", a."approved_at", a."rejected_at") AS "acted_at"
    FROM "clearer_fee_adjustments" a
    JOIN "clearer_fees" f ON f."id" = a."fee_id"
    JOIN "clearers" cl ON cl."id" = f."clearer_id"
    JOIN "shipments" s ON s."id" = f."shipment_id"
  UNION ALL
  SELECT 'FEE_PAYMENT', p."id", p."currency"::text, p."amount", p."payment_date", p."approval_status"::text,
         p."created_by", p."created_at", p."version", p."rejection_reason",
         cl."full_name", s."file_no",
         GREATEST(p."created_at", p."reviewed_at", p."manager_at", p."approved_at", p."rejected_at") AS "acted_at"
    FROM "clearer_fee_payments" p
    JOIN "clearers" cl ON cl."id" = p."clearer_id"
    LEFT JOIN "clearer_fees" f ON f."id" = p."fee_id"
    LEFT JOIN "shipments" s ON s."id" = f."shipment_id"
  UNION ALL
  SELECT 'INVOICE', i."id", i."currency"::text, i."total", i."invoice_date", i."approval_status"::text,
         i."created_by", i."created_at", i."version", i."rejection_reason",
         k."name", s."file_no",
         GREATEST(i."created_at", i."reviewed_at", i."manager_at", i."approved_at", i."rejected_at") AS "acted_at"
    FROM "invoices" i
    JOIN "shipments" s ON s."id" = i."shipment_id"
    JOIN "clients" k ON k."id" = s."client_id"
   WHERE i."voided_at" IS NULL
  UNION ALL
  SELECT 'COLLECTION', c."id", c."currency"::text, c."amount", c."collection_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         k."name", (SELECT s."file_no" FROM "shipments" s WHERE s."id" = c."shipment_id"),
         GREATEST(c."created_at", c."reviewed_at", c."manager_at", c."approved_at", c."rejected_at") AS "acted_at"
    FROM "collections" c JOIN "clients" k ON k."id" = c."client_id"
  UNION ALL
  SELECT 'PARTY', p."id", p."currency"::text, p."amount", p."movement_date", p."approval_status"::text,
         p."created_by", p."created_at", p."version", p."rejection_reason",
         ip."name", NULL,
         GREATEST(p."created_at", p."reviewed_at", p."manager_at", p."approved_at", p."rejected_at") AS "acted_at"
    FROM "party_movements" p JOIN "internal_parties" ip ON ip."id" = p."party_id"
  UNION ALL
  SELECT 'ASSET', t."id", 'EGP', t."amount", t."tx_date", t."approval_status"::text,
         t."created_by", t."created_at", t."version", t."rejection_reason",
         concat_ws(' · ', fa."name", t."party"), NULL,
         GREATEST(t."created_at", t."reviewed_at", t."manager_at", t."approved_at", t."rejected_at") AS "acted_at"
    FROM "asset_transactions" t JOIN "fixed_assets" fa ON fa."id" = t."asset_id"
  UNION ALL
  SELECT 'CARD', c."id", 'EGP', (c."amount" + c."commission")::numeric(14,2), c."payment_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         cl."full_name", s."file_no",
         GREATEST(c."created_at", c."reviewed_at", c."manager_at", c."approved_at", c."rejected_at") AS "acted_at"
    FROM "card_payments" c
    JOIN "clearers" cl ON cl."id" = c."clearer_id"
    JOIN "shipments" s ON s."id" = c."shipment_id"
   WHERE c."voided_at" IS NULL
  UNION ALL
  SELECT 'TRANSPORT_CLAIM', c."id", 'EGP', (c."amount" + c."demurrage" + c."items_total")::numeric(14,2), c."invoice_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         ts."name", s."file_no",
         GREATEST(c."created_at", c."reviewed_at", c."manager_at", c."approved_at", c."rejected_at") AS "acted_at"
    FROM "transport_claims" c
    JOIN "transport_suppliers" ts ON ts."id" = c."supplier_id"
    JOIN "shipments" s ON s."id" = c."shipment_id"
  UNION ALL
  SELECT 'TRANSPORT', p."id", a."currency"::text, p."amount", p."payment_date", p."approval_status"::text,
         p."created_by", p."created_at", p."version", p."rejection_reason",
         ts."name", NULL,
         GREATEST(p."created_at", p."reviewed_at", p."manager_at", p."approved_at", p."rejected_at") AS "acted_at"
    FROM "transport_payments" p
    JOIN "money_accounts" a ON a."id" = p."account_id"
    JOIN "transport_suppliers" ts ON ts."id" = p."supplier_id"
  UNION ALL
  SELECT 'PERMIT_COPY', c."id", 'EGP', (c."amount" + c."tip")::numeric(14,2), c."copy_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         cl."full_name", s."file_no",
         GREATEST(c."created_at", c."reviewed_at", c."manager_at", c."approved_at", c."rejected_at") AS "acted_at"
    FROM "permit_copies" c
    JOIN "clearers" cl ON cl."id" = c."clearer_id"
    JOIN "shipments" s ON s."id" = c."shipment_id";
