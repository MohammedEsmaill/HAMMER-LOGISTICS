-- Dec 2026: a transport supplier's invoice as the office reads it, like the clearer's settlement:
-- النولون (its 14% apart when the supplier's tax invoice includes it: the net is our cost, the
-- VAT input tax), البياتات (on the client's STATEMENT, the client's accountant may change it)
-- and the receipts (named from their own list, on the STATEMENT at their price; إكراميات not).
-- A factory's invoices (TRUCKING, CLEARANCE) carry VAT or not. Old invoices keep their numbers:
-- their amount is the freight without VAT, their demurrage the بياتات.
-- AlterTable
ALTER TABLE "factories" ADD COLUMN     "invoices_with_vat" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "transport_claims" ADD COLUMN     "demurrage_billed" DECIMAL(14,2),
ADD COLUMN     "demurrage_count" INTEGER,
ADD COLUMN     "freight_vat" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "freight_vat_included" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "items_total" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "tax_invoice_no" TEXT,
ADD COLUMN     "tips_total" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "transport_receipt_items" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "not_billable" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_receipt_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_claim_items" (
    "id" SERIAL NOT NULL,
    "claim_id" INTEGER NOT NULL,
    "line_no" INTEGER NOT NULL,
    "item_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(14,2) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "receipt_no" TEXT,
    "not_billable" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "transport_claim_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "transport_receipt_items_name_key" ON "transport_receipt_items"("name");

-- CreateIndex
CREATE INDEX "transport_claim_items_item_id_idx" ON "transport_claim_items"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "transport_claim_items_claim_id_line_no_key" ON "transport_claim_items"("claim_id", "line_no");

-- AddForeignKey
ALTER TABLE "transport_claim_items" ADD CONSTRAINT "transport_claim_items_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "transport_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_claim_items" ADD CONSTRAINT "transport_claim_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transport_receipt_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "transport_claims" ADD CONSTRAINT "transport_claims_vat_check"
  CHECK ("freight_vat" >= 0 AND "freight_vat" <= "amount" AND ("freight_vat_included" OR "freight_vat" = 0));
ALTER TABLE "transport_claim_items" ADD CONSTRAINT "transport_claim_items_amount_check"
  CHECK ("quantity" > 0 AND "unit_price" >= 0 AND "amount" = round("quantity" * "unit_price", 2));

INSERT INTO "transport_receipt_items" ("name", "not_billable") VALUES
  ('توكيل', false), ('ميزان', false), ('إشعاع', false), ('محافظة', false), ('نفق', false),
  ('كارتة طريق', false), ('علم وزن', false), ('ساحة انتظار', false), ('غسيل', false),
  ('هيئة', false), ('جيش', false), ('زيادة وزن', false), ('نباطشية', false), ('تعتيق', false),
  ('لا مانع', false), ('إكراميات', true)
ON CONFLICT ("name") DO NOTHING;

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
    FROM "custodies" c WHERE c."status" = 'SETTLED' AND c."holder_type" <> 'CLEARER'
  UNION ALL -- a clearer's custody is approved when given; the shipment's settlement on its own
  SELECT 'CUSTODY', c."id", c."currency"::text, c."amount", c."issue_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         (SELECT cl."full_name" FROM "clearers" cl WHERE cl."id" = c."clearer_id"),
         (SELECT s."file_no" FROM "shipments" s WHERE s."id" = c."shipment_id")
    FROM "custodies" c WHERE c."holder_type" = 'CLEARER' AND c."cancelled_at" IS NULL
  UNION ALL
  SELECT 'SETTLEMENT', t."id", 'EGP', (t."fee" + t."cash_total")::numeric(14,2), t."settlement_date", t."approval_status"::text,
         t."created_by", t."created_at", t."version", t."rejection_reason",
         cl."full_name", s."file_no"
    FROM "clearer_settlements" t
    JOIN "clearers" cl ON cl."id" = t."clearer_id"
    JOIN "shipments" s ON s."id" = t."shipment_id"
   WHERE t."status" = 'SAVED'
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
    JOIN "clearers" cl ON cl."id" = p."clearer_id"
    LEFT JOIN "clearer_fees" f ON f."id" = p."fee_id"
    LEFT JOIN "shipments" s ON s."id" = f."shipment_id"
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
   WHERE c."voided_at" IS NULL
  UNION ALL
  SELECT 'TRANSPORT_CLAIM', c."id", 'EGP', (c."amount" + c."demurrage" + c."items_total")::numeric(14,2), c."invoice_date", c."approval_status"::text,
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
    JOIN "transport_suppliers" ts ON ts."id" = p."supplier_id"
  UNION ALL
  SELECT 'PERMIT_COPY', c."id", 'EGP', (c."amount" + c."tip")::numeric(14,2), c."copy_date", c."approval_status"::text,
         c."created_by", c."created_at", c."version", c."rejection_reason",
         cl."full_name", s."file_no"
    FROM "permit_copies" c
    JOIN "clearers" cl ON cl."id" = c."clearer_id"
    JOIN "shipments" s ON s."id" = c."shipment_id";

CREATE OR REPLACE VIEW "gl_lines_v" AS
WITH legs AS (
  -- opening balances of the cash boxes and bank accounts
  SELECT a."created_at"::date AS entry_date, a."currency"::text AS currency,
         'OPENING' AS source_type, a."id" AS source_id, a."name" AS ref,
         'رصيد افتتاحي' AS description,
         NULL::int AS client_id, NULL::int AS clearer_id, NULL::int AS employee_id,
         NULL::int AS party_id, NULL::int AS shipment_id,
         x.k AS account_key, x.d AS debit, x.c AS credit
    FROM "money_accounts" a,
         LATERAL (VALUES ('MA:' || a."id", a."opening_balance", 0::numeric),
                         ('OPENING', 0::numeric, a."opening_balance")) x(k, d, c)
   WHERE a."opening_balance" <> 0

  UNION ALL -- transfers between our accounts, and the bank's charges on them
  SELECT t."transfer_date", t."currency"::text, 'TRANSFER', t."id", 'TR-' || t."id",
         'تحويل' || COALESCE(' · شيك ' || t."cheque_no", ''),
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "transfers" t,
         LATERAL (VALUES ('MA:' || t."to_account_id", t."amount", 0::numeric),
                         ('MA:' || t."from_account_id", 0::numeric, t."amount"),
                         ('BANK_CHARGES', t."bank_charges", 0::numeric),
                         ('MA:' || t."from_account_id", 0::numeric, t."bank_charges")) x(k, d, c)

  UNION ALL -- funding from the management, bank charges, cash adjustments
  SELECT o."movement_date", a."currency"::text, 'OTHER', o."id", 'OM-' || o."id", o."reason",
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "other_movements" o
    JOIN "money_accounts" a ON a."id" = o."account_id",
         LATERAL (SELECT CASE o."kind" WHEN 'FUNDING' THEN 'FUNDING'
                                       WHEN 'BANK_CHARGES' THEN 'BANK_CHARGES'
                                       ELSE 'ADJUSTMENT' END AS other) k,
         LATERAL (VALUES ('MA:' || o."account_id",
                          CASE WHEN o."direction" = 'IN' THEN o."amount" ELSE 0 END,
                          CASE WHEN o."direction" = 'OUT' THEN o."amount" ELSE 0 END),
                         (k.other,
                          CASE WHEN o."direction" = 'OUT' THEN o."amount" ELSE 0 END,
                          CASE WHEN o."direction" = 'IN' THEN o."amount" ELSE 0 END)) x(k, d, c)

  UNION ALL -- salaries: the expense is the net paid plus the advance taken back
  SELECT s."payment_date", s."currency"::text, 'SALARY', s."id", 'SL-' || s."id",
         'مرتب ' || to_char(s."salary_month", 'MM-YYYY'),
         NULL, NULL, s."employee_id", NULL, NULL, x.k, x.d, x.c
    FROM "salary_payments" s,
         LATERAL (VALUES ('SALARIES', s."net" + s."advance_deduction", 0::numeric),
                         ('MA:' || s."account_id", 0::numeric, s."net"),
                         ('EMPLOYEE_ADVANCES', 0::numeric, s."advance_deduction")) x(k, d, c)

  UNION ALL -- advances to employees
  SELECT v."advance_date", v."currency"::text, 'ADVANCE', v."id", 'AD-' || v."id", 'سلفة',
         NULL, NULL, v."employee_id", NULL, NULL, x.k, x.d, x.c
    FROM "employee_advances" v,
         LATERAL (VALUES ('EMPLOYEE_ADVANCES', v."amount", 0::numeric),
                         ('MA:' || v."account_id", 0::numeric, v."amount")) x(k, d, c)

  UNION ALL -- general expenses by their main category, and the bank's charges
  SELECT e."expense_date", e."currency"::text, 'EXPENSE', e."id", 'EX-' || e."id",
         et."name" || ' · ' || e."payee",
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "general_expenses" e
    JOIN "expense_types" et ON et."id" = e."expense_type_id",
         LATERAL (VALUES ('EXP:' || COALESCE(et."category"::text, 'GENERAL_EXPENSES'), e."amount", 0::numeric),
                         ('MA:' || e."account_id", 0::numeric, e."amount"),
                         ('BANK_CHARGES', e."bank_charges", 0::numeric),
                         ('MA:' || e."account_id", 0::numeric, e."bank_charges")) x(k, d, c)

  UNION ALL -- a custody issued: the holder owes it until settled
  SELECT c."issue_date", c."currency"::text, 'CUSTODY', c."id", c."custody_no", 'صرف عهدة',
         NULL, c."clearer_id", c."agent_employee_id", NULL, c."shipment_id", x.k, x.d, x.c
    FROM "custodies" c,
         LATERAL (VALUES ('CUSTODY', c."amount", 0::numeric),
                         -- a custody from before the system came against the opening balances
                         (CASE WHEN c."prior" THEN 'OPENING' ELSE 'MA:' || c."source_account_id" END, 0::numeric, c."amount"),
                         ('BANK_CHARGES', c."bank_charges", 0::numeric),
                         ('MA:' || c."source_account_id", 0::numeric, c."bank_charges")) x(k, d, c)

  UNION ALL -- settled: what was spent is the client's to pay back; the rest comes back,
            -- or stays with the clearer against his fees; an overspend is paid out
  SELECT c."settlement_date", c."currency"::text, 'CUSTODY', c."id", c."custody_no", 'تصفية عهدة',
         NULL, c."clearer_id", c."agent_employee_id", NULL, c."shipment_id", x.k, x.d, x.c
    FROM "custodies" c,
         LATERAL (SELECT COALESCE(SUM(i."amount"), 0) AS "tips" FROM "custody_items" i
                   WHERE i."custody_id" = c."id" AND i."not_billable") tp,
         LATERAL (VALUES ('REIMBURSABLE', c."spent_amount" - tp."tips", 0::numeric),
                         ('CLEARANCE_TIPS', tp."tips", 0::numeric),
                         ('MA:' || c."source_account_id", c."returned_amount", 0::numeric),
                         ('CLEARER_PAYABLE', c."kept_amount", 0::numeric),
                         ('CUSTODY', 0::numeric, c."amount"),
                         ('MA:' || COALESCE(c."extra_account_id", c."source_account_id"), 0::numeric, c."extra_amount")) x(k, d, c)
   WHERE c."status" = 'SETTLED' AND c."settlement_id" IS NULL

  UNION ALL -- a clearer's settlement of a shipment: what he paid in cash is the client's to pay
            -- back, his fee our cost; it closes the shipment's custodies, the difference is his
  SELECT t."settlement_date", 'EGP', 'SETTLEMENT', t."id", t."settlement_no", 'تصفية شحنة',
         NULL, t."clearer_id", NULL, NULL, t."shipment_id", x.k, x.d, x.c
    FROM "clearer_settlements" t,
         LATERAL (SELECT COALESCE(SUM(i."amount"), 0) AS "tips" FROM "custody_items" i
                   WHERE i."settlement_id" = t."id" AND i."not_billable") tp,
         LATERAL (VALUES ('REIMBURSABLE', t."cash_total" - tp."tips", 0::numeric),
                         ('CLEARANCE_TIPS', tp."tips", 0::numeric),
                         ('CLEARER_FEES', t."fee", 0::numeric),
                         ('CUSTODY', 0::numeric, t."custody_total"),
                         ('CLEARER_PAYABLE', GREATEST(-t."difference", 0), GREATEST(t."difference", 0))) x(k, d, c)
   WHERE t."status" = 'SAVED'

  UNION ALL -- a clearer's balance from before the system: + owed to him, − he owes us
  SELECT COALESCE(cl."opening_date", cl."created_at"::date), 'EGP', 'CLEARER_OPENING', cl."id", cl."full_name", 'رصيد سابق للمستخلص',
         NULL, cl."id", NULL, NULL, NULL, x.k, x.d, x.c
    FROM "clearers" cl,
         LATERAL (VALUES ('CLEARER_PAYABLE', GREATEST(-cl."opening_balance", 0), GREATEST(cl."opening_balance", 0)),
                         ('OPENING', GREATEST(cl."opening_balance", 0), GREATEST(-cl."opening_balance", 0))) x(k, d, c)
   WHERE cl."opening_balance" <> 0

  UNION ALL -- a clearer's fee, owed from the settlement it was computed with
  SELECT c."settlement_date", 'EGP', 'FEE', f."id", c."custody_no", 'أتعاب مستخلص',
         NULL, f."clearer_id", NULL, NULL, f."shipment_id", x.k, x.d, x.c
    FROM "clearer_fees" f
    JOIN "custodies" c ON c."id" = f."custody_id",
         LATERAL (VALUES ('CLEARER_FEES', f."amount", 0::numeric),
                         ('CLEARER_PAYABLE', 0::numeric, f."amount")) x(k, d, c)

  UNION ALL -- its adjustments (+ or −)
  SELECT j."adjustment_date", 'EGP', 'FEE_ADJUSTMENT', j."id", 'FA-' || j."id", 'تسوية أتعاب',
         NULL, f."clearer_id", NULL, NULL, f."shipment_id", x.k, x.d, x.c
    FROM "clearer_fee_adjustments" j
    JOIN "clearer_fees" f ON f."id" = j."fee_id",
         LATERAL (VALUES ('CLEARER_FEES', GREATEST(j."amount", 0), GREATEST(-j."amount", 0)),
                         ('CLEARER_PAYABLE', GREATEST(-j."amount", 0), GREATEST(j."amount", 0))) x(k, d, c)

  UNION ALL -- paying a clearer, and the bank's charges
  SELECT p."payment_date", p."currency"::text, 'FEE_PAYMENT', p."id", 'FP-' || p."id", 'سداد للمستخلص',
         NULL, p."clearer_id", NULL, NULL, f."shipment_id", x.k, x.d, x.c
    FROM "clearer_fee_payments" p
    LEFT JOIN "clearer_fees" f ON f."id" = p."fee_id",
         LATERAL (VALUES ('CLEARER_PAYABLE', p."amount", 0::numeric),
                         ('MA:' || p."account_id", 0::numeric, p."amount"),
                         ('BANK_CHARGES', p."bank_charges", 0::numeric),
                         ('MA:' || p."account_id", 0::numeric, p."bank_charges")) x(k, d, c)

  UNION ALL -- a client statement: the client owes it; it closes what was spent for them,
            -- and the difference is the markup
  SELECT i."invoice_date", i."currency"::text, 'INVOICE', i."id", i."invoice_no", 'كشف حساب العميل',
         s."client_id", NULL, NULL, NULL, i."shipment_id", x.k, x.d, x.c
    FROM "invoices" i
    JOIN "shipments" s ON s."id" = i."shipment_id",
         LATERAL (SELECT COALESCE(SUM(ci."amount"), 0) AS actual
                    FROM "custody_items" ci
                    LEFT JOIN "custodies" c ON c."id" = ci."custody_id"
                    LEFT JOIN "clearer_settlements" t ON t."id" = ci."settlement_id"
                   WHERE (c."shipment_id" = i."shipment_id" AND c."status" = 'SETTLED' AND c."currency" = i."currency")
                      OR (t."shipment_id" = i."shipment_id" AND t."status" = 'SAVED' AND i."currency" = 'EGP')) a0,
         -- and the receipts paid with the visa card, with its commission
         LATERAL (SELECT a0.actual + COALESCE(SUM(v."amount" + v."commission"), 0) AS actual
                    FROM "card_payments" v
                   WHERE v."shipment_id" = i."shipment_id" AND i."currency" = 'EGP' AND v."voided_at" IS NULL) a,
         LATERAL (VALUES ('RECEIVABLE', i."total", 0::numeric),
                         ('REIMBURSABLE', 0::numeric, a.actual),
                         ('MARKUP', GREATEST(a.actual - i."total", 0), GREATEST(i."total" - a.actual, 0))) x(k, d, c)
   WHERE i."type" = 'STATEMENT' AND i."voided_at" IS NULL AND i."approval_status" = 'APPROVED'

  UNION ALL -- the clearance invoice: our revenue and the VAT owed on it
  SELECT i."invoice_date", i."currency"::text, 'INVOICE', i."id", i."invoice_no", 'فاتورة تخليص',
         s."client_id", NULL, NULL, NULL, i."shipment_id", x.k, x.d, x.c
    FROM "invoices" i
    JOIN "shipments" s ON s."id" = i."shipment_id",
         LATERAL (VALUES ('RECEIVABLE', i."total", 0::numeric),
                         ('WHT_RECEIVABLE', i."wht", 0::numeric),
                         ('CLEARANCE_REVENUE', 0::numeric, i."subtotal"),
                         ('VAT_PAYABLE', 0::numeric, i."vat_amount")) x(k, d, c)
   WHERE i."type" = 'CLEARANCE' AND i."voided_at" IS NULL AND i."approval_status" = 'APPROVED'

  UNION ALL -- the trucking invoice: our transport revenue and the VAT owed on it
  SELECT i."invoice_date", i."currency"::text, 'INVOICE', i."id", i."invoice_no", 'فاتورة نقل',
         s."client_id", NULL, NULL, NULL, i."shipment_id", x.k, x.d, x.c
    FROM "invoices" i
    JOIN "shipments" s ON s."id" = i."shipment_id",
         LATERAL (VALUES ('RECEIVABLE', i."total", 0::numeric),
                         ('WHT_RECEIVABLE', i."wht", 0::numeric),
                         ('TRUCKING_REVENUE', 0::numeric, i."subtotal"),
                         ('VAT_PAYABLE', 0::numeric, i."vat_amount")) x(k, d, c)
   WHERE i."type"::text = 'TRUCKING' AND i."voided_at" IS NULL AND i."approval_status" = 'APPROVED'

  UNION ALL -- a transport supplier's invoice: the cost of trucking, owed to the supplier
  SELECT c."invoice_date", 'EGP', 'TRANSPORT_CLAIM', c."id", c."invoice_no", 'فاتورة مورد النقل · ' || ts."name",
         NULL, NULL, NULL, NULL, c."shipment_id", x.k, x.d, x.c
    FROM "transport_claims" c
    JOIN "transport_suppliers" ts ON ts."id" = c."supplier_id",
         LATERAL (VALUES ('TRANSPORT_COST', c."amount" - c."freight_vat", 0::numeric),
                         ('VAT_INPUT', c."freight_vat", 0::numeric),
                         ('REIMBURSABLE', c."demurrage" + c."items_total" - c."tips_total", 0::numeric),
                         ('CLEARANCE_TIPS', c."tips_total", 0::numeric),
                         ('TRANSPORT_PAYABLE', 0::numeric, c."amount" + c."demurrage" + c."items_total")) x(k, d, c)
   WHERE c."approval_status" <> 'REJECTED'

  UNION ALL -- a transport supplier's balance from before the system: owed to it (or paid in advance) against the opening equity
  SELECT COALESCE(ts."opening_date", ts."created_at"::date), 'EGP', 'SUPPLIER_OPENING', ts."id", ts."name", 'رصيد سابق لمورد النقل',
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "transport_suppliers" ts,
         LATERAL (VALUES ('TRANSPORT_PAYABLE', GREATEST(-ts."opening_balance", 0), GREATEST(ts."opening_balance", 0)),
                         ('OPENING', GREATEST(ts."opening_balance", 0), GREATEST(-ts."opening_balance", 0))) x(k, d, c)
   WHERE ts."opening_balance" <> 0

  UNION ALL -- paying a transport supplier, and the bank's charges
  SELECT p."payment_date", a."currency"::text, 'TRANSPORT', p."id", 'TP-' || p."id", 'صرف لمورد النقل · ' || ts."name",
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "transport_payments" p
    JOIN "transport_suppliers" ts ON ts."id" = p."supplier_id"
    JOIN "money_accounts" a ON a."id" = p."account_id",
         LATERAL (VALUES ('TRANSPORT_PAYABLE', p."amount", 0::numeric),
                         ('MA:' || p."account_id", 0::numeric, p."amount"),
                         ('BANK_CHARGES', p."bank_charges", 0::numeric),
                         ('MA:' || p."account_id", 0::numeric, p."bank_charges")) x(k, d, c)

  UNION ALL -- a client's balance from before the system: owed (or paid in advance) against the opening equity
  SELECT COALESCE(k."opening_date", k."created_at"::date), x.cur, 'CLIENT_OPENING', k."id", k."name", 'رصيد سابق للعميل',
         k."id", NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "clients" k,
         LATERAL (VALUES ('EGP', 'RECEIVABLE', GREATEST(k."opening_egp", 0), GREATEST(-k."opening_egp", 0)),
                         ('EGP', 'OPENING', GREATEST(-k."opening_egp", 0), GREATEST(k."opening_egp", 0)),
                         ('USD', 'RECEIVABLE', GREATEST(k."opening_usd", 0), GREATEST(-k."opening_usd", 0)),
                         ('USD', 'OPENING', GREATEST(-k."opening_usd", 0), GREATEST(k."opening_usd", 0))) x(cur, k, d, c)
   WHERE (x.cur = 'EGP' AND k."opening_egp" <> 0) OR (x.cur = 'USD' AND k."opening_usd" <> 0)

  UNION ALL -- a shipment receipt paid with the visa card: on the client's account, out of the card
  SELECT v."payment_date", 'EGP', 'CARD', v."id", 'VC-' || v."id", 'صرف من الفيزا · ' || v."reference",
         s."client_id", NULL, NULL, NULL, v."shipment_id", x.k, x.d, x.c
    FROM "card_payments" v
    JOIN "shipments" s ON s."id" = v."shipment_id",
         LATERAL (VALUES ('REIMBURSABLE', v."amount" + v."commission", 0::numeric),
                         ('MA:' || v."account_id", 0::numeric, v."amount" + v."commission")) x(k, d, c)
   WHERE v."voided_at" IS NULL

  UNION ALL -- نسخة السماح: the copy is the client's to pay back, the tip our cost; both owed to the clearer
  SELECT v."copy_date", 'EGP', 'PERMIT_COPY', v."id", 'PC-' || v."id", 'نسخة سماح' || COALESCE(' · ' || v."reference", ''),
         s."client_id", v."clearer_id", NULL, NULL, v."shipment_id", x.k, x.d, x.c
    FROM "permit_copies" v
    JOIN "shipments" s ON s."id" = v."shipment_id",
         LATERAL (VALUES ('REIMBURSABLE', v."amount", 0::numeric),
                         ('CLEARANCE_TIPS', v."tip", 0::numeric),
                         ('CLEARER_PAYABLE', 0::numeric, v."amount" + v."tip")) x(k, d, c)
   WHERE v."approval_status" <> 'REJECTED'

  UNION ALL -- collecting from a client
  SELECT l."collection_date", l."currency"::text, 'COLLECTION', l."id", 'CL-' || l."id", 'تحصيل',
         l."client_id", NULL, NULL, NULL, l."shipment_id", x.k, x.d, x.c
    FROM "collections" l,
         LATERAL (VALUES ('MA:' || l."account_id", l."amount", 0::numeric),
                         ('RECEIVABLE', 0::numeric, l."amount")) x(k, d, c)

  UNION ALL -- the sister companies and owners: money in or out on their current account
  SELECT m."movement_date", m."currency"::text, 'PARTY', m."id", 'PM-' || m."id",
         CASE m."kind" WHEN 'FUNDING' THEN 'تمويل' WHEN 'PAYMENT' THEN 'صرف' ELSE 'سداد مديونيات مشتركة' END
           || COALESCE(' · ' || m."payee", ''),
         NULL, NULL, NULL, m."party_id", NULL, x.k, x.d, x.c
    FROM "party_movements" m,
         LATERAL (VALUES ('MA:' || m."account_id",
                          CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE 0 END,
                          CASE WHEN m."direction" = 'OUT' THEN m."amount" ELSE 0 END),
                         ('PARTY:' || m."party_id",
                          CASE WHEN m."direction" = 'OUT' THEN m."amount" ELSE 0 END,
                          CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE 0 END),
                         ('BANK_CHARGES', m."bank_charges", 0::numeric),
                         ('MA:' || m."account_id", 0::numeric, m."bank_charges")) x(k, d, c)

  UNION ALL -- a fixed asset the company had before enters the books the day it is registered:
            -- its cost, the depreciation built up until then, the rest against the opening balances
  SELECT a."created_at"::date, 'EGP', 'ASSET', a."id", a."asset_no", 'أصل ثابت موجود · ' || a."name",
         NULL, NULL, a."custodian_employee_id", NULL, NULL, x.k, x.d, x.c
    FROM "fixed_assets" a,
         LATERAL (SELECT COALESCE(SUM(CASE WHEN n = a."useful_life_months"
                                           THEN a."cost" - round(a."cost" / a."useful_life_months", 2) * (a."useful_life_months" - 1)
                                           ELSE round(a."cost" / a."useful_life_months", 2) END), 0) AS "acc"
                    FROM generate_series(1, a."useful_life_months") n
                   WHERE (date_trunc('month', a."acquired_on") + (n || ' month')::interval - interval '1 day')::date < a."created_at"::date) dep,
         LATERAL (VALUES ('FIXED_ASSETS', a."cost", 0::numeric),
                         ('ACC_DEPRECIATION', 0::numeric, dep."acc"),
                         ('OPENING', 0::numeric, a."cost" - dep."acc")) x(k, d, c)
   WHERE a."acquisition" = 'EXISTING'

  UNION ALL -- buying a fixed asset, with the bank's charges
  SELECT t."tx_date", 'EGP', 'ASSET_TX', t."id", 'AT-' || t."id", 'شراء أصل · ' || a."asset_no" || ' · ' || a."name",
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "asset_transactions" t JOIN "fixed_assets" a ON a."id" = t."asset_id",
         LATERAL (VALUES ('FIXED_ASSETS', t."amount", 0::numeric),
                         ('MA:' || t."account_id", 0::numeric, t."amount"),
                         ('BANK_CHARGES', t."bank_charges", 0::numeric),
                         ('MA:' || t."account_id", 0::numeric, t."bank_charges")) x(k, d, c)
   WHERE t."kind" = 'PURCHASE'

  UNION ALL -- depreciation, straight-line: one share at each month end from the month acquired,
            -- the last share taking the rounding, none after the asset leaves
  SELECT d."month_end", 'EGP', 'DEPRECIATION', a."id", a."asset_no",
         'إهلاك ' || to_char(d."month_end", 'YYYY-MM') || ' · ' || a."name",
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "fixed_assets" a,
         LATERAL (SELECT (date_trunc('month', a."acquired_on") + (n || ' month')::interval - interval '1 day')::date AS "month_end",
                         CASE WHEN n = a."useful_life_months"
                              THEN a."cost" - round(a."cost" / a."useful_life_months", 2) * (a."useful_life_months" - 1)
                              ELSE round(a."cost" / a."useful_life_months", 2) END AS "share"
                    FROM generate_series(1, a."useful_life_months") n) d,
         LATERAL (VALUES ('DEPRECIATION', d."share", 0::numeric),
                         ('ACC_DEPRECIATION', 0::numeric, d."share")) x(k, d, c)
   WHERE d."month_end" <= CURRENT_DATE
     AND (a."disposed_on" IS NULL OR d."month_end" <= a."disposed_on")
     -- a device had before: what came before its registration is in its opening entry
     AND (a."acquisition" = 'PURCHASED' OR d."month_end" >= a."created_at"::date)

  UNION ALL -- selling or scrapping: the cost and its depreciation leave, the price comes in,
            -- and what is left is a gain or a loss
  SELECT t."tx_date", 'EGP', 'ASSET_TX', t."id", 'AT-' || t."id",
         CASE t."kind" WHEN 'SALE' THEN 'بيع أصل · ' ELSE 'تكهين أصل · ' END || a."asset_no" || ' · ' || a."name",
         NULL, NULL, NULL, NULL, NULL, x.k, x.d, x.c
    FROM "asset_transactions" t JOIN "fixed_assets" a ON a."id" = t."asset_id",
         LATERAL (SELECT COALESCE(SUM(CASE WHEN n = a."useful_life_months"
                                           THEN a."cost" - round(a."cost" / a."useful_life_months", 2) * (a."useful_life_months" - 1)
                                           ELSE round(a."cost" / a."useful_life_months", 2) END), 0) AS "acc"
                    FROM generate_series(1, a."useful_life_months") n
                   WHERE (date_trunc('month', a."acquired_on") + (n || ' month')::interval - interval '1 day')::date <= LEAST(t."tx_date", CURRENT_DATE)) dep,
         LATERAL (VALUES ('ACC_DEPRECIATION', dep."acc", 0::numeric),
                         ('MA:' || COALESCE(t."account_id", 0), t."amount", 0::numeric),
                         ('FIXED_ASSETS', 0::numeric, a."cost"),
                         ('ASSET_DISPOSAL', GREATEST(a."cost" - dep."acc" - t."amount", 0), GREATEST(t."amount" - (a."cost" - dep."acc"), 0))) x(k, d, c)
   WHERE t."kind" IN ('SALE', 'SCRAP')
)
SELECT * FROM legs WHERE debit <> 0 OR credit <> 0;
