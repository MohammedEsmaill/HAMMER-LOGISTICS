-- How each factory is billed: the VAT flag becomes one of three systems
CREATE TYPE "BillingSystem" AS ENUM ('NON_TAX', 'TAX', 'TAX_SPECIAL');

-- The clearer settlement's fixed items: receipts (a number at settling) or customs offers
CREATE TYPE "SettlementItemKind" AS ENUM ('RECEIPT', 'OFFER');

-- بيان سعر
ALTER TYPE "InvoiceType" ADD VALUE 'PRICE_STATEMENT';

ALTER TABLE "factories" ADD COLUMN "billing_system" "BillingSystem" NOT NULL DEFAULT 'TAX';
UPDATE "factories" SET "billing_system" = 'NON_TAX' WHERE "invoices_with_vat" = false;
ALTER TABLE "factories" DROP COLUMN "invoices_with_vat";

-- the items listed so far are the customs offers
ALTER TABLE "settlement_items" ADD COLUMN "kind" "SettlementItemKind" NOT NULL DEFAULT 'OFFER';

ALTER TABLE "shipment_accounts" ADD COLUMN "clearance_base_price" DECIMAL(14,2),
ADD COLUMN "clearance_extra_count" INTEGER,
ADD COLUMN "clearance_extra_price" DECIMAL(14,2),
ADD COLUMN "trucking_count" INTEGER,
ADD COLUMN "trucking_price" DECIMAL(14,2);

ALTER TABLE "statement_extra_lines" ADD COLUMN "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
ADD COLUMN "target" "InvoiceType" NOT NULL DEFAULT 'STATEMENT';

ALTER TABLE "transport_receipt_items" ADD COLUMN "per_container" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "price" DECIMAL(14,2);

-- the container weight belongs to the transport settlement: moved there at the same
-- price, and stopped on the clearer's list (the settlements already saved keep it)
INSERT INTO "transport_receipt_items" ("name", "price", "per_container")
SELECT 'مصاريف وزن الحاوية', "price", "per_container"
FROM "settlement_items"
WHERE "name" LIKE '%وزن الحاوية%'
ORDER BY "id"
LIMIT 1
ON CONFLICT ("name") DO UPDATE SET "price" = EXCLUDED."price", "per_container" = EXCLUDED."per_container";
UPDATE "settlement_items" SET "is_active" = false WHERE "name" LIKE '%وزن الحاوية%';

CREATE TABLE "statement_line_settings" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "ref_id" INTEGER NOT NULL,
    "target" "InvoiceType",
    "quantity" DECIMAL(10,2),
    "unit_price" DECIMAL(14,2),
    "updated_by" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "statement_line_settings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "statement_line_settings_shipment_id_idx" ON "statement_line_settings"("shipment_id");
CREATE UNIQUE INDEX "statement_line_settings_source_ref_id_key" ON "statement_line_settings"("source", "ref_id");

ALTER TABLE "statement_line_settings" ADD CONSTRAINT "statement_line_settings_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "statement_line_settings" ADD CONSTRAINT "statement_line_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- each invoice line says whether it is our price (revenue) or an expense billed back:
-- an invoice of any kind posts from its lines (the old ones as they did)
ALTER TABLE "invoice_lines" ADD COLUMN "revenue" TEXT;
UPDATE "invoice_lines" l SET "revenue" = i."type"::text
  FROM "invoices" i
 WHERE i."id" = l."invoice_id" AND i."type"::text IN ('CLEARANCE', 'TRUCKING');

CREATE OR REPLACE VIEW "gl_lines_v" AS
 WITH legs AS (
         SELECT a.created_at::date AS entry_date,
            a.currency::text AS currency,
            'OPENING'::text AS source_type,
            a.id AS source_id,
            a.name AS ref,
            'رصيد افتتاحي'::text AS description,
            NULL::integer AS client_id,
            NULL::integer AS clearer_id,
            NULL::integer AS employee_id,
            NULL::integer AS party_id,
            NULL::integer AS shipment_id,
            x.k AS account_key,
            x.d AS debit,
            x.c AS credit
           FROM money_accounts a,
            LATERAL ( VALUES ('MA:'::text || a.id,a.opening_balance,0::numeric), ('OPENING'::text,0::numeric,a.opening_balance)) x(k, d, c)
          WHERE a.opening_balance <> 0::numeric
        UNION ALL
         SELECT t.transfer_date,
            t.currency::text AS currency,
            'TRANSFER'::text AS text,
            t.id,
            'TR-'::text || t.id,
            'تحويل'::text || COALESCE(' · شيك '::text || t.cheque_no, ''::text),
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM transfers t,
            LATERAL ( VALUES ('MA:'::text || t.to_account_id,t.amount,0::numeric), ('MA:'::text || t.from_account_id,0::numeric,t.amount), ('BANK_CHARGES'::text,t.bank_charges,0::numeric), ('MA:'::text || t.from_account_id,0::numeric,t.bank_charges)) x(k, d, c)
        UNION ALL
         SELECT o.movement_date,
            a.currency::text AS currency,
            'OTHER'::text AS text,
            o.id,
            'OM-'::text || o.id,
            o.reason,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM other_movements o
             JOIN money_accounts a ON a.id = o.account_id,
            LATERAL ( SELECT
                        CASE
                            WHEN o.kind::text = 'INTEREST'::text THEN 'OWNER_INTEREST'::text
                            WHEN o.kind = 'FUNDING'::"OtherMovementKind" THEN 'FUNDING'::text
                            WHEN o.kind = 'BANK_CHARGES'::"OtherMovementKind" THEN 'BANK_CHARGES'::text
                            ELSE 'ADJUSTMENT'::text
                        END AS other) k,
            LATERAL ( VALUES ('MA:'::text || o.account_id,
                        CASE
                            WHEN o.direction = 'IN'::"MoneyDirection" THEN o.amount
                            ELSE 0::numeric
                        END,
                        CASE
                            WHEN o.direction = 'OUT'::"MoneyDirection" THEN o.amount
                            ELSE 0::numeric
                        END), (k.other,
                        CASE
                            WHEN o.direction = 'OUT'::"MoneyDirection" THEN o.amount
                            ELSE 0::numeric
                        END,
                        CASE
                            WHEN o.direction = 'IN'::"MoneyDirection" THEN o.amount
                            ELSE 0::numeric
                        END)) x(k, d, c)
        UNION ALL
         SELECT s.payment_date,
            s.currency::text AS currency,
            'SALARY'::text AS text,
            s.id,
            'SL-'::text || s.id,
            'مرتب '::text || to_char(s.salary_month::timestamp with time zone, 'MM-YYYY'::text),
            NULL::integer AS int4,
            NULL::integer AS int4,
            s.employee_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM salary_payments s,
            LATERAL ( VALUES ('SALARIES'::text,s.net + s.advance_deduction,0::numeric), ('MA:'::text || s.account_id,0::numeric,s.net), ('EMPLOYEE_ADVANCES'::text,0::numeric,s.advance_deduction)) x(k, d, c)
        UNION ALL
         SELECT v.advance_date,
            v.currency::text AS currency,
            'ADVANCE'::text AS text,
            v.id,
            'AD-'::text || v.id,
            'سلفة'::text AS text,
            NULL::integer AS int4,
            NULL::integer AS int4,
            v.employee_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM employee_advances v,
            LATERAL ( VALUES ('EMPLOYEE_ADVANCES'::text,v.amount,0::numeric), ('MA:'::text || v.account_id,0::numeric,v.amount)) x(k, d, c)
        UNION ALL
         SELECT e.expense_date,
            e.currency::text AS currency,
            'EXPENSE'::text AS text,
            e.id,
            'EX-'::text || e.id,
            (et.name || ' · '::text) || e.payee,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM general_expenses e
             JOIN expense_types et ON et.id = e.expense_type_id,
            LATERAL ( VALUES ('EXP:'::text || COALESCE(et.category::text, 'GENERAL_EXPENSES'::text),e.amount,0::numeric), ('MA:'::text || e.account_id,0::numeric,e.amount), ('BANK_CHARGES'::text,e.bank_charges,0::numeric), ('MA:'::text || e.account_id,0::numeric,e.bank_charges)) x(k, d, c)
        UNION ALL
         SELECT c.issue_date,
            c.currency::text AS currency,
            'CUSTODY'::text AS text,
            c.id,
            c.custody_no,
            'صرف عهدة'::text AS text,
            NULL::integer AS int4,
            c.clearer_id,
            c.agent_employee_id,
            NULL::integer AS int4,
            c.shipment_id,
            x.k,
            x.d,
            x.c
           FROM custodies c,
            LATERAL ( VALUES ('CUSTODY'::text,c.amount,0::numeric), (
                        CASE
                            WHEN c.prior THEN 'OPENING'::text
                            ELSE 'MA:'::text || c.source_account_id
                        END,0::numeric,c.amount), ('BANK_CHARGES'::text,c.bank_charges,0::numeric), ('MA:'::text || c.source_account_id,0::numeric,c.bank_charges)) x(k, d, c)
          WHERE NOT c.direct_transfer
        UNION ALL
         SELECT c.issue_date,
            c.currency::text AS currency,
            'CUSTODY'::text AS text,
            c.id,
            c.custody_no,
            'تحويل لخط ملاحي'::text AS text,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            c.shipment_id,
            x.k,
            x.d,
            x.c
           FROM custodies c,
            LATERAL ( VALUES ('REIMBURSABLE'::text,c.amount + c.bank_charges,0::numeric), ('MA:'::text || c.source_account_id,0::numeric,c.amount + c.bank_charges)) x(k, d, c)
          WHERE c.direct_transfer
        UNION ALL
         SELECT c.settlement_date,
            c.currency::text AS currency,
            'CUSTODY'::text AS text,
            c.id,
            c.custody_no,
            'تصفية عهدة'::text AS text,
            NULL::integer AS int4,
            c.clearer_id,
            c.agent_employee_id,
            NULL::integer AS int4,
            c.shipment_id,
            x.k,
            x.d,
            x.c
           FROM custodies c,
            LATERAL ( SELECT COALESCE(sum(i.amount), 0::numeric) AS tips
                   FROM custody_items i
                  WHERE i.custody_id = c.id AND i.not_billable) tp,
            LATERAL ( VALUES ('REIMBURSABLE'::text,c.spent_amount - tp.tips,0::numeric), ('CLEARANCE_TIPS'::text,tp.tips,0::numeric), ('MA:'::text || c.source_account_id,c.returned_amount,0::numeric), ('CLEARER_PAYABLE'::text,c.kept_amount,0::numeric), ('CUSTODY'::text,0::numeric,c.amount), ('MA:'::text || COALESCE(c.extra_account_id, c.source_account_id),0::numeric,c.extra_amount)) x(k, d, c)
          WHERE c.status = 'SETTLED'::"CustodyStatus" AND c.settlement_id IS NULL AND NOT c.direct_transfer
        UNION ALL
         SELECT t.settlement_date,
            'EGP'::text AS text,
            'SETTLEMENT'::text AS text,
            t.id,
            t.settlement_no,
            'تصفية شحنة'::text AS text,
            NULL::integer AS int4,
            t.clearer_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            t.shipment_id,
            x.k,
            x.d,
            x.c
           FROM clearer_settlements t,
            LATERAL ( SELECT COALESCE(sum(i.amount), 0::numeric) AS tips
                   FROM custody_items i
                  WHERE i.settlement_id = t.id AND i.not_billable) tp,
            LATERAL ( VALUES ('REIMBURSABLE'::text,t.cash_total - tp.tips,0::numeric), ('CLEARANCE_TIPS'::text,tp.tips,0::numeric), ('CLEARER_FEES'::text,t.fee,0::numeric), ('CUSTODY'::text,0::numeric,t.custody_total), ('CLEARER_PAYABLE'::text,GREATEST(- t.difference, 0::numeric),GREATEST(t.difference, 0::numeric))) x(k, d, c)
          WHERE t.status = 'SAVED'::"ClearerSettlementStatus"
        UNION ALL
         SELECT COALESCE(cl.opening_date, cl.created_at::date) AS "coalesce",
            'EGP'::text AS text,
            'CLEARER_OPENING'::text AS text,
            cl.id,
            cl.full_name,
            'رصيد سابق للمستخلص'::text AS text,
            NULL::integer AS int4,
            cl.id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM clearers cl,
            LATERAL ( VALUES ('CLEARER_PAYABLE'::text,GREATEST(- cl.opening_balance, 0::numeric),GREATEST(cl.opening_balance, 0::numeric)), ('OPENING'::text,GREATEST(cl.opening_balance, 0::numeric),GREATEST(- cl.opening_balance, 0::numeric))) x(k, d, c)
          WHERE cl.opening_balance <> 0::numeric
        UNION ALL
         SELECT c.settlement_date,
            'EGP'::text AS text,
            'FEE'::text AS text,
            f.id,
            c.custody_no,
            'أتعاب مستخلص'::text AS text,
            NULL::integer AS int4,
            f.clearer_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            f.shipment_id,
            x.k,
            x.d,
            x.c
           FROM clearer_fees f
             JOIN custodies c ON c.id = f.custody_id,
            LATERAL ( VALUES ('CLEARER_FEES'::text,f.amount,0::numeric), ('CLEARER_PAYABLE'::text,0::numeric,f.amount)) x(k, d, c)
        UNION ALL
         SELECT j.adjustment_date,
            'EGP'::text AS text,
            'FEE_ADJUSTMENT'::text AS text,
            j.id,
            'FA-'::text || j.id,
            'تسوية أتعاب'::text AS text,
            NULL::integer AS int4,
            f.clearer_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            f.shipment_id,
            x.k,
            x.d,
            x.c
           FROM clearer_fee_adjustments j
             JOIN clearer_fees f ON f.id = j.fee_id,
            LATERAL ( VALUES ('CLEARER_FEES'::text,GREATEST(j.amount, 0::numeric),GREATEST(- j.amount, 0::numeric)), ('CLEARER_PAYABLE'::text,GREATEST(- j.amount, 0::numeric),GREATEST(j.amount, 0::numeric))) x(k, d, c)
        UNION ALL
         SELECT p.payment_date,
            p.currency::text AS currency,
            'FEE_PAYMENT'::text AS text,
            p.id,
            'FP-'::text || p.id,
            'سداد للمستخلص'::text AS text,
            NULL::integer AS int4,
            p.clearer_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            f.shipment_id,
            x.k,
            x.d,
            x.c
           FROM clearer_fee_payments p
             LEFT JOIN clearer_fees f ON f.id = p.fee_id,
            LATERAL ( VALUES ('CLEARER_PAYABLE'::text,p.amount,0::numeric), ('MA:'::text || p.account_id,0::numeric,p.amount), ('BANK_CHARGES'::text,p.bank_charges,0::numeric), ('MA:'::text || p.account_id,0::numeric,p.bank_charges)) x(k, d, c)
        UNION ALL
         SELECT i.invoice_date,
            i.currency::text AS currency,
            'INVOICE'::text AS text,
            i.id,
            i.invoice_no,
                CASE i.type
                    WHEN 'STATEMENT'::"InvoiceType" THEN 'كشف حساب العميل'::text
                    WHEN 'CLEARANCE'::"InvoiceType" THEN 'فاتورة تخليص'::text
                    WHEN 'TRUCKING'::"InvoiceType" THEN 'فاتورة نقل'::text
                    ELSE 'بيان سعر'::text
                END AS "case",
            s.client_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            i.shipment_id,
            x.k,
            x.d,
            x.c
           FROM invoices i
             JOIN shipments s ON s.id = i.shipment_id,
            LATERAL ( SELECT COALESCE(sum(l.total) FILTER (WHERE l.revenue = 'CLEARANCE'::text), 0::numeric) AS clearance,
                    COALESCE(sum(l.total) FILTER (WHERE l.revenue = 'TRUCKING'::text), 0::numeric) AS trucking
                   FROM invoice_lines l
                  WHERE l.invoice_id = i.id) r,
            LATERAL ( SELECT i.subtotal - r.clearance - r.trucking AS billed,
                    i.id = (( SELECT j.id
                           FROM invoices j
                          WHERE j.shipment_id = i.shipment_id AND j.currency = i.currency AND j.voided_at IS NULL AND j.approval_status = 'APPROVED'::"ApprovalStatus" AND (j.type = 'STATEMENT'::"InvoiceType" OR j.subtotal > (( SELECT COALESCE(sum(l2.total), 0::numeric) AS "coalesce"
                                   FROM invoice_lines l2
                                  WHERE l2.invoice_id = j.id AND l2.revenue IS NOT NULL)))
                          ORDER BY (j.type = 'STATEMENT'::"InvoiceType") DESC, j.id
                         LIMIT 1)) AS clears) b,
            LATERAL ( SELECT COALESCE(sum(ci.amount), 0::numeric) AS actual
                   FROM custody_items ci
                     LEFT JOIN custodies c ON c.id = ci.custody_id
                     LEFT JOIN clearer_settlements t ON t.id = ci.settlement_id
                  WHERE b.clears AND (c.shipment_id = i.shipment_id AND c.status = 'SETTLED'::"CustodyStatus" AND c.currency = i.currency OR t.shipment_id = i.shipment_id AND t.status = 'SAVED'::"ClearerSettlementStatus" AND i.currency = 'EGP'::"Currency")) a0,
            LATERAL ( SELECT a0.actual + COALESCE(sum(v.amount + v.commission), 0::numeric) AS actual
                   FROM card_payments v
                  WHERE b.clears AND v.shipment_id = i.shipment_id AND i.currency = 'EGP'::"Currency" AND v.voided_at IS NULL) a,
            LATERAL ( SELECT CASE WHEN b.clears THEN a.actual - b.billed ELSE - b.billed END AS m) mk,
            LATERAL ( VALUES ('RECEIVABLE'::text,i.total,0::numeric), ('WHT_RECEIVABLE'::text,i.wht,0::numeric), ('VAT_PAYABLE'::text,0::numeric,i.vat_amount), ('CLEARANCE_REVENUE'::text,0::numeric,r.clearance), ('TRUCKING_REVENUE'::text,0::numeric,r.trucking), ('REIMBURSABLE'::text,0::numeric,CASE WHEN b.clears THEN a.actual ELSE 0::numeric END), ('MARKUP'::text,GREATEST(mk.m, 0::numeric),GREATEST(- mk.m, 0::numeric))) x(k, d, c)
          WHERE i.voided_at IS NULL AND i.approval_status = 'APPROVED'::"ApprovalStatus"
        UNION ALL
         SELECT c.invoice_date,
            'EGP'::text AS text,
            'TRANSPORT_CLAIM'::text AS text,
            c.id,
            c.invoice_no,
            'فاتورة مورد النقل · '::text || ts.name,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            c.shipment_id,
            x.k,
            x.d,
            x.c
           FROM transport_claims c
             JOIN transport_suppliers ts ON ts.id = c.supplier_id,
            LATERAL ( VALUES ('TRANSPORT_COST'::text,c.amount - c.freight_vat,0::numeric), ('VAT_INPUT'::text,c.freight_vat,0::numeric), ('REIMBURSABLE'::text,c.demurrage + c.items_total - c.tips_total,0::numeric), ('CLEARANCE_TIPS'::text,c.tips_total,0::numeric), ('TRANSPORT_PAYABLE'::text,0::numeric,c.amount + c.demurrage + c.items_total)) x(k, d, c)
          WHERE c.approval_status = 'APPROVED'::"ApprovalStatus"
        UNION ALL
         SELECT COALESCE(ts.opening_date, ts.created_at::date) AS "coalesce",
            'EGP'::text AS text,
            'SUPPLIER_OPENING'::text AS text,
            ts.id,
            ts.name,
            'رصيد سابق لمورد النقل'::text AS text,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM transport_suppliers ts,
            LATERAL ( VALUES ('TRANSPORT_PAYABLE'::text,GREATEST(- ts.opening_balance, 0::numeric),GREATEST(ts.opening_balance, 0::numeric)), ('OPENING'::text,GREATEST(ts.opening_balance, 0::numeric),GREATEST(- ts.opening_balance, 0::numeric))) x(k, d, c)
          WHERE ts.opening_balance <> 0::numeric
        UNION ALL
         SELECT p.payment_date,
            a.currency::text AS currency,
            'TRANSPORT'::text AS text,
            p.id,
            'TP-'::text || p.id,
            'صرف لمورد النقل · '::text || ts.name,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM transport_payments p
             JOIN transport_suppliers ts ON ts.id = p.supplier_id
             JOIN money_accounts a ON a.id = p.account_id,
            LATERAL ( VALUES ('TRANSPORT_PAYABLE'::text,p.amount,0::numeric), ('MA:'::text || p.account_id,0::numeric,p.amount), ('BANK_CHARGES'::text,p.bank_charges,0::numeric), ('MA:'::text || p.account_id,0::numeric,p.bank_charges)) x(k, d, c)
        UNION ALL
         SELECT COALESCE(k.opening_date, k.created_at::date) AS "coalesce",
            x.cur,
            'CLIENT_OPENING'::text AS text,
            k.id,
            k.name,
            'رصيد سابق للعميل'::text AS text,
            k.id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM clients k,
            LATERAL ( VALUES ('EGP'::text,'RECEIVABLE'::text,GREATEST(k.opening_egp, 0::numeric),GREATEST(- k.opening_egp, 0::numeric)), ('EGP'::text,'OPENING'::text,GREATEST(- k.opening_egp, 0::numeric),GREATEST(k.opening_egp, 0::numeric)), ('USD'::text,'RECEIVABLE'::text,GREATEST(k.opening_usd, 0::numeric),GREATEST(- k.opening_usd, 0::numeric)), ('USD'::text,'OPENING'::text,GREATEST(- k.opening_usd, 0::numeric),GREATEST(k.opening_usd, 0::numeric))) x(cur, k, d, c)
          WHERE x.cur = 'EGP'::text AND k.opening_egp <> 0::numeric OR x.cur = 'USD'::text AND k.opening_usd <> 0::numeric
        UNION ALL
         SELECT v.payment_date,
            'EGP'::text AS text,
            'CARD'::text AS text,
            v.id,
            'VC-'::text || v.id,
            'صرف من الفيزا · '::text || v.reference,
            s.client_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            v.shipment_id,
            x.k,
            x.d,
            x.c
           FROM card_payments v
             JOIN shipments s ON s.id = v.shipment_id,
            LATERAL ( VALUES ('REIMBURSABLE'::text,v.amount + v.commission,0::numeric), ('MA:'::text || v.account_id,0::numeric,v.amount + v.commission)) x(k, d, c)
          WHERE v.voided_at IS NULL
        UNION ALL
         SELECT v.copy_date,
            'EGP'::text AS text,
            'PERMIT_COPY'::text AS text,
            v.id,
            'PC-'::text || v.id,
            'نسخة سماح'::text || COALESCE(' · '::text || v.reference, ''::text),
            s.client_id,
            v.clearer_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            v.shipment_id,
            x.k,
            x.d,
            x.c
           FROM permit_copies v
             JOIN shipments s ON s.id = v.shipment_id,
            LATERAL ( VALUES ('REIMBURSABLE'::text,v.amount,0::numeric), ('CLEARANCE_TIPS'::text,v.tip,0::numeric), ('CLEARER_PAYABLE'::text,0::numeric,v.amount + v.tip)) x(k, d, c)
          WHERE v.approval_status <> 'REJECTED'::"ApprovalStatus"
        UNION ALL
         SELECT COALESCE(l.deposit_date, l.collection_date) AS collection_date,
            l.currency::text AS currency,
            'COLLECTION'::text AS text,
            l.id,
            'CL-'::text || l.id,
            'تحصيل'::text AS text,
            l.client_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            l.shipment_id,
            x.k,
            x.d,
            x.c
           FROM collections l,
            LATERAL ( VALUES ('MA:'::text || l.account_id,l.amount,0::numeric), ('RECEIVABLE'::text,0::numeric,l.amount)) x(k, d, c)
          WHERE l.deposit_status::text = 'DEPOSITED'::text
        UNION ALL
         SELECT m.movement_date,
            m.currency::text AS currency,
            'PARTY'::text AS text,
            m.id,
            'PM-'::text || m.id,
                CASE m.kind
                    WHEN 'FUNDING'::"PartyMovementKind" THEN 'تمويل'::text
                    WHEN 'PAYMENT'::"PartyMovementKind" THEN 'صرف'::text
                    ELSE 'سداد مديونيات مشتركة'::text
                END || COALESCE(' · '::text || m.payee, ''::text),
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            m.party_id,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM party_movements m,
            LATERAL ( VALUES ('MA:'::text || m.account_id,
                        CASE
                            WHEN m.direction = 'IN'::"MoneyDirection" THEN m.amount
                            ELSE 0::numeric
                        END,
                        CASE
                            WHEN m.direction = 'OUT'::"MoneyDirection" THEN m.amount
                            ELSE 0::numeric
                        END), ('PARTY:'::text || m.party_id,
                        CASE
                            WHEN m.direction = 'OUT'::"MoneyDirection" THEN m.amount
                            ELSE 0::numeric
                        END,
                        CASE
                            WHEN m.direction = 'IN'::"MoneyDirection" THEN m.amount
                            ELSE 0::numeric
                        END), ('BANK_CHARGES'::text,m.bank_charges,0::numeric), ('MA:'::text || m.account_id,0::numeric,m.bank_charges)) x(k, d, c)
        UNION ALL
         SELECT a.created_at::date AS created_at,
            'EGP'::text AS text,
            'ASSET'::text AS text,
            a.id,
            a.asset_no,
            'أصل ثابت موجود · '::text || a.name,
            NULL::integer AS int4,
            NULL::integer AS int4,
            a.custodian_employee_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM fixed_assets a,
            LATERAL ( SELECT COALESCE(sum(
                        CASE
                            WHEN n.n = a.useful_life_months THEN a.cost - round(a.cost / a.useful_life_months::numeric, 2) * (a.useful_life_months - 1)::numeric
                            ELSE round(a.cost / a.useful_life_months::numeric, 2)
                        END), 0::numeric) AS acc
                   FROM generate_series(1, a.useful_life_months) n(n)
                  WHERE (date_trunc('month'::text, a.acquired_on::timestamp with time zone) + ((n.n || ' month'::text)::interval) - '1 day'::interval)::date < a.created_at::date) dep,
            LATERAL ( VALUES ('FIXED_ASSETS'::text,a.cost,0::numeric), ('ACC_DEPRECIATION'::text,0::numeric,dep.acc), ('OPENING'::text,0::numeric,a.cost - dep.acc)) x(k, d, c)
          WHERE a.acquisition = 'EXISTING'::"AssetAcquisition"
        UNION ALL
         SELECT t.tx_date,
            'EGP'::text AS text,
            'ASSET_TX'::text AS text,
            t.id,
            'AT-'::text || t.id,
            (('شراء أصل · '::text || a.asset_no) || ' · '::text) || a.name,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM asset_transactions t
             JOIN fixed_assets a ON a.id = t.asset_id,
            LATERAL ( VALUES ('FIXED_ASSETS'::text,t.amount,0::numeric), ('MA:'::text || t.account_id,0::numeric,t.amount), ('BANK_CHARGES'::text,t.bank_charges,0::numeric), ('MA:'::text || t.account_id,0::numeric,t.bank_charges)) x(k, d, c)
          WHERE t.kind = 'PURCHASE'::"AssetTransactionKind"
        UNION ALL
         SELECT d.month_end,
            'EGP'::text AS text,
            'DEPRECIATION'::text AS text,
            a.id,
            a.asset_no,
            (('إهلاك '::text || to_char(d.month_end::timestamp with time zone, 'YYYY-MM'::text)) || ' · '::text) || a.name,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM fixed_assets a,
            LATERAL ( SELECT (date_trunc('month'::text, a.acquired_on::timestamp with time zone) + ((n.n || ' month'::text)::interval) - '1 day'::interval)::date AS month_end,
                        CASE
                            WHEN n.n = a.useful_life_months THEN a.cost - round(a.cost / a.useful_life_months::numeric, 2) * (a.useful_life_months - 1)::numeric
                            ELSE round(a.cost / a.useful_life_months::numeric, 2)
                        END AS share
                   FROM generate_series(1, a.useful_life_months) n(n)) d,
            LATERAL ( VALUES ('DEPRECIATION'::text,d.share,0::numeric), ('ACC_DEPRECIATION'::text,0::numeric,d.share)) x(k, d, c)
          WHERE d.month_end <= CURRENT_DATE AND (a.disposed_on IS NULL OR d.month_end <= a.disposed_on) AND (a.acquisition = 'PURCHASED'::"AssetAcquisition" OR d.month_end >= a.created_at::date)
        UNION ALL
         SELECT t.tx_date,
            'EGP'::text AS text,
            'ASSET_TX'::text AS text,
            t.id,
            'AT-'::text || t.id,
            ((
                CASE t.kind
                    WHEN 'SALE'::"AssetTransactionKind" THEN 'بيع أصل · '::text
                    ELSE 'تكهين أصل · '::text
                END || a.asset_no) || ' · '::text) || a.name,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            x.k,
            x.d,
            x.c
           FROM asset_transactions t
             JOIN fixed_assets a ON a.id = t.asset_id,
            LATERAL ( SELECT COALESCE(sum(
                        CASE
                            WHEN n.n = a.useful_life_months THEN a.cost - round(a.cost / a.useful_life_months::numeric, 2) * (a.useful_life_months - 1)::numeric
                            ELSE round(a.cost / a.useful_life_months::numeric, 2)
                        END), 0::numeric) AS acc
                   FROM generate_series(1, a.useful_life_months) n(n)
                  WHERE (date_trunc('month'::text, a.acquired_on::timestamp with time zone) + ((n.n || ' month'::text)::interval) - '1 day'::interval)::date <= LEAST(t.tx_date, CURRENT_DATE)) dep,
            LATERAL ( VALUES ('ACC_DEPRECIATION'::text,dep.acc,0::numeric), ('MA:'::text || COALESCE(t.account_id, 0),t.amount,0::numeric), ('FIXED_ASSETS'::text,0::numeric,a.cost), ('ASSET_DISPOSAL'::text,GREATEST(a.cost - dep.acc - t.amount, 0::numeric),GREATEST(t.amount - (a.cost - dep.acc), 0::numeric))) x(k, d, c)
          WHERE t.kind = ANY (ARRAY['SALE'::"AssetTransactionKind", 'SCRAP'::"AssetTransactionKind"])
        )
 SELECT entry_date,
    currency,
    source_type,
    source_id,
    ref,
    description,
    client_id,
    clearer_id,
    employee_id,
    party_id,
    shipment_id,
    account_key,
    debit,
    credit
   FROM legs
  WHERE debit <> 0::numeric OR credit <> 0::numeric;
