-- A lost visa card: reported (stopped, with the bank's report number and time), its
-- balance moved to the new one; the lines on its bank statement with no receipt: a claim
-- on the bank (until it pays back), the company's loss, or on the holder (a payment to the
-- clearer, an advance to the employee). A card's balance may be capped.
ALTER TYPE "OtherMovementKind" ADD VALUE IF NOT EXISTS 'CARD_CLAIM';
ALTER TYPE "OtherMovementKind" ADD VALUE IF NOT EXISTS 'CARD_LOSS';
ALTER TYPE "InboxKind" ADD VALUE IF NOT EXISTS 'CARD_CHECK';

ALTER TABLE "money_accounts"
  ADD COLUMN "max_balance" DECIMAL(14,2),
  ADD COLUMN "lost_at" TIMESTAMP(3),
  ADD COLUMN "lost_report_no" TEXT,
  ADD COLUMN "lost_last_use" TEXT,
  ADD COLUMN "lost_notes" TEXT,
  ADD COLUMN "replaced_by_id" INTEGER;
ALTER TABLE "money_accounts" ADD CONSTRAINT "money_accounts_replaced_by_id_fkey" FOREIGN KEY ("replaced_by_id") REFERENCES "money_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- a claim's pay-back: the claim it settles
ALTER TABLE "other_movements" ADD COLUMN "claim_of_id" INTEGER;
ALTER TABLE "other_movements" ADD CONSTRAINT "other_movements_claim_of_id_fkey" FOREIGN KEY ("claim_of_id") REFERENCES "other_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "other_movements_claim_of_id_idx" ON "other_movements"("claim_of_id");

-- the ledger: a claim on the bank is an asset until paid back, a card's loss an expense
CREATE OR REPLACE VIEW gl_lines_base_v AS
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
                            WHEN o.kind::text = 'CARD_CLAIM'::text THEN 'BANK_CLAIMS'::text
                            WHEN o.kind::text = 'CARD_LOSS'::text THEN 'CARD_LOSSES'::text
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
                CASE
                    WHEN c.holder_type = 'WAY_OUT'::"CustodyHolder" THEN 'معاملة دولاري'::text
                    ELSE 'تحويل لخط ملاحي'::text
                END AS text,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            c.shipment_id,
            x.k,
            x.d,
            x.c
           FROM custodies c,
            LATERAL ( VALUES ('REIMBURSABLE'::text,c.amount +
                        CASE
                            WHEN c.charges_on_client THEN c.bank_charges
                            ELSE 0::numeric
                        END,0::numeric), ('BANK_CHARGES'::text,
                        CASE
                            WHEN c.charges_on_client THEN 0::numeric
                            ELSE c.bank_charges
                        END,0::numeric), ('MA:'::text || c.source_account_id,0::numeric,c.amount + c.bank_charges)) x(k, d, c)
          WHERE c.direct_transfer
        UNION ALL
         SELECT c.settlement_date,
            c.currency::text AS currency,
            'CUSTODY'::text AS text,
            c.id,
            c.custody_no,
                CASE
                    WHEN c.holder_type = 'WAY_OUT'::"CustodyHolder" THEN 'إلغاء معاملة دولاري'::text
                    ELSE 'إلغاء تحويل لخط ملاحي'::text
                END AS text,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            c.shipment_id,
            x.k,
            x.d,
            x.c
           FROM custodies c,
            LATERAL ( VALUES ('MA:'::text || c.source_account_id,c.returned_amount,0::numeric), ('REIMBURSABLE'::text,0::numeric,c.returned_amount)) x(k, d, c)
          WHERE c.direct_transfer AND c.cancelled_at IS NOT NULL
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
            LATERAL ( SELECT COALESCE(sum(a_1.delta_subtotal), 0::numeric) AS sub,
                    COALESCE(sum(a_1.delta_vat), 0::numeric) AS vat,
                    COALESCE(sum(a_1.delta_subtotal) FILTER (WHERE a_1.revenue = 'CLEARANCE'::text), 0::numeric) AS clr,
                    COALESCE(sum(a_1.delta_subtotal) FILTER (WHERE a_1.revenue = 'TRUCKING'::text), 0::numeric) AS trk
                   FROM invoice_adjustments a_1
                  WHERE a_1.invoice_id = i.id AND a_1.status = 'APPLIED'::"AdjustmentStatus") adj,
            LATERAL ( SELECT i.subtotal - adj.sub - (r.clearance - adj.clr) - (r.trucking - adj.trk) AS billed,
                    i.id = (( SELECT j.id
                           FROM invoices j
                          WHERE j.shipment_id = i.shipment_id AND j.currency = i.currency AND j.voided_at IS NULL AND j.approval_status = 'APPROVED'::"ApprovalStatus" AND (j.type = 'STATEMENT'::"InvoiceType" OR j.subtotal > (( SELECT COALESCE(sum(l2.total), 0::numeric) AS "coalesce"
                                   FROM invoice_lines l2
                                  WHERE l2.invoice_id = j.id AND l2.revenue IS NOT NULL)))
                          ORDER BY (j.type = 'STATEMENT'::"InvoiceType") DESC, j.id
                         LIMIT 1)) AS clears) b,
            LATERAL ( SELECT COALESCE(( SELECT sum(ci.amount) AS sum
                           FROM custodies c
                             JOIN custody_items ci ON ci.custody_id = c.id
                          WHERE b.clears AND c.shipment_id = i.shipment_id AND c.status = 'SETTLED'::"CustodyStatus" AND c.currency = i.currency), 0::numeric) + COALESCE(( SELECT sum(ci.amount) AS sum
                           FROM clearer_settlements t
                             JOIN custody_items ci ON ci.settlement_id = t.id
                             LEFT JOIN custodies c ON c.id = ci.custody_id
                          WHERE b.clears AND t.shipment_id = i.shipment_id AND t.status = 'SAVED'::"ClearerSettlementStatus" AND i.currency = 'EGP'::"Currency" AND NOT COALESCE(c.shipment_id = i.shipment_id AND c.status = 'SETTLED'::"CustodyStatus" AND c.currency = i.currency, false)), 0::numeric) AS actual) a0,
            LATERAL ( SELECT a0.actual + COALESCE(sum(v.amount + v.commission), 0::numeric) AS actual
                   FROM card_payments v
                  WHERE b.clears AND v.shipment_id = i.shipment_id AND i.currency = 'EGP'::"Currency" AND v.voided_at IS NULL AND v.approval_status <> 'CANCELLED'::"ApprovalStatus") a,
            LATERAL ( SELECT
                        CASE
                            WHEN b.clears THEN a.actual - b.billed
                            ELSE - b.billed
                        END AS m) mk,
            LATERAL ( VALUES ('RECEIVABLE'::text,i.total - adj.sub - adj.vat,0::numeric), ('WHT_RECEIVABLE'::text,i.wht,0::numeric), ('VAT_PAYABLE'::text,0::numeric,i.vat_amount - adj.vat), ('CLEARANCE_REVENUE'::text,0::numeric,r.clearance - adj.clr), ('TRUCKING_REVENUE'::text,0::numeric,r.trucking - adj.trk), ('REIMBURSABLE'::text,0::numeric,
                        CASE
                            WHEN b.clears THEN a.actual
                            ELSE 0::numeric
                        END), ('MARKUP'::text,GREATEST(mk.m, 0::numeric),GREATEST(- mk.m, 0::numeric))) x(k, d, c)
          WHERE i.voided_at IS NULL AND i.approval_status = 'APPROVED'::"ApprovalStatus"
        UNION ALL
         SELECT a.adjustment_date,
            i.currency::text AS currency,
            'INVOICE'::text AS text,
            i.id,
            i.invoice_no,
            'تعديل فاتورة'::text AS text,
            s.client_id,
            NULL::integer AS int4,
            NULL::integer AS int4,
            NULL::integer AS int4,
            i.shipment_id,
            x.k,
            x.d,
            x.c
           FROM invoice_adjustments a
             JOIN invoices i ON i.id = a.invoice_id
             JOIN shipments s ON s.id = i.shipment_id,
            LATERAL ( VALUES ('RECEIVABLE'::text,GREATEST(a.delta_subtotal + a.delta_vat, 0::numeric),GREATEST(- (a.delta_subtotal + a.delta_vat), 0::numeric)), ('VAT_PAYABLE'::text,GREATEST(- a.delta_vat, 0::numeric),GREATEST(a.delta_vat, 0::numeric)), (
                        CASE a.revenue
                            WHEN 'CLEARANCE'::text THEN 'CLEARANCE_REVENUE'::text
                            WHEN 'TRUCKING'::text THEN 'TRUCKING_REVENUE'::text
                            ELSE 'MARKUP'::text
                        END,GREATEST(- a.delta_subtotal, 0::numeric),GREATEST(a.delta_subtotal, 0::numeric))) x(k, d, c)
          WHERE a.status = 'APPLIED'::"AdjustmentStatus" AND i.voided_at IS NULL AND i.approval_status = 'APPROVED'::"ApprovalStatus"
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

-- a claim goes out (and its pay-back comes in), a loss goes out
ALTER TABLE "other_movements" DROP CONSTRAINT "other_movements_kind_direction";
ALTER TABLE "other_movements" ADD CONSTRAINT "other_movements_kind_direction" CHECK (
  ("kind"::text = 'FUNDING' AND "direction" = 'IN')
  OR ("kind"::text IN ('BANK_CHARGES', 'CARD_LOSS') AND "direction" = 'OUT')
  OR ("kind"::text = 'CARD_CLAIM' AND ("claim_of_id" IS NOT NULL) = ("direction" = 'IN'))
  OR "kind"::text IN ('ADJUSTMENT', 'INTEREST')
);
ALTER TABLE "other_movements" ADD CONSTRAINT "other_movements_claim_only" CHECK (
  "claim_of_id" IS NULL OR "kind"::text = 'CARD_CLAIM'
);

-- the journal: a card's claim, its pay-back, a card's loss, by name
CREATE OR REPLACE VIEW journal_base_v AS
 SELECT 'TRANSFER'::text AS type,
    t.id,
    'TR-'::text || t.id AS ref,
    t.transfer_date AS operation_date,
    t.currency::text AS currency,
    t.amount,
    'MOVE'::text AS flow,
    t.from_account_id,
    t.to_account_id,
    NULL::text AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text,
        CASE
            WHEN t.cheque_no IS NOT NULL THEN
            CASE t.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || t.cheque_no
            ELSE NULL::text
        END,
        CASE
            WHEN t.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || t.bank_charges
            ELSE NULL::text
        END, t.notes) AS description,
    t.approval_status::text AS approval_status,
    t.created_by,
    t.created_at,
    false AS restricted
   FROM transfers t
UNION ALL
 SELECT 'OTHER'::text AS type,
    o.id,
        CASE
            WHEN o.kind::text = 'INTEREST'::text THEN 'IR-'::text || o.id
            ELSE 'OM-'::text || o.id
        END AS ref,
    o.movement_date AS operation_date,
    a.currency::text AS currency,
    o.amount,
    o.direction::text AS flow,
        CASE
            WHEN o.direction = 'OUT'::"MoneyDirection" THEN o.account_id
            ELSE NULL::integer
        END AS from_account_id,
        CASE
            WHEN o.direction = 'IN'::"MoneyDirection" THEN o.account_id
            ELSE NULL::integer
        END AS to_account_id,
    ( SELECT COALESCE(p.name, b.name) AS "coalesce"
           FROM beneficiaries b
             LEFT JOIN internal_parties p ON p.id = b.party_id
          WHERE b.id = o.beneficiary_id) AS counterparty,
    NULL::text AS file_no,
        CASE
            WHEN o.kind::text = 'INTEREST'::text THEN concat_ws(' · '::text, 'عائد دائن'::text,
            CASE
                WHEN o.direction = 'IN'::"MoneyDirection" THEN 'وارد'::text
                ELSE 'تحويل للمالك'::text
            END)
            ELSE concat_ws(' · '::text,
            CASE o.kind::text
                WHEN 'FUNDING'::text THEN 'تمويل'::text
                WHEN 'BANK_CHARGES'::text THEN 'مصاريف بنكية'::text
                WHEN 'CARD_LOSS'::text THEN 'خسارة فيزا'::text
                WHEN 'CARD_CLAIM'::text THEN
                CASE
                    WHEN o.direction = 'IN'::"MoneyDirection" THEN 'استرداد مطالبة من البنك'::text
                    ELSE 'مطالبة على البنك'::text
                END
                ELSE 'تسوية'::text
            END, o.reason)
        END AS description,
    o.approval_status::text AS approval_status,
    o.created_by,
    o.created_at,
    false AS restricted
   FROM other_movements o
     JOIN money_accounts a ON a.id = o.account_id
UNION ALL
 SELECT 'SALARY'::text AS type,
    s.id,
    'SL-'::text || s.id AS ref,
    s.payment_date AS operation_date,
    s.currency::text AS currency,
    s.net AS amount,
    'OUT'::text AS flow,
    s.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    e.full_name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, 'مرتب '::text || to_char(s.salary_month::timestamp with time zone, 'YYYY-MM'::text), 'تحويل '::text || s.reference, s.notes) AS description,
    s.approval_status::text AS approval_status,
    s.created_by,
    s.created_at,
    true AS restricted
   FROM salary_payments s
     JOIN employees e ON e.id = s.employee_id
UNION ALL
 SELECT 'ADVANCE'::text AS type,
    v.id,
    'AD-'::text || v.id AS ref,
    v.advance_date AS operation_date,
    v.currency::text AS currency,
    v.amount,
    'OUT'::text AS flow,
    v.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    e.full_name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, 'سلفة', 'تحويل '::text || v.reference, v.notes) AS description,
    v.approval_status::text AS approval_status,
    v.created_by,
    v.created_at,
    true AS restricted
   FROM employee_advances v
     JOIN employees e ON e.id = v.employee_id
UNION ALL
 SELECT 'EXPENSE'::text AS type,
    x.id,
    'EX-'::text || x.id AS ref,
    x.expense_date AS operation_date,
    x.currency::text AS currency,
    (x.amount + x.bank_charges)::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    x.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    x.payee AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, et.name, 'إيصال '::text || x.receipt_no,
        CASE
            WHEN x.reference IS NOT NULL THEN
            CASE x.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || x.reference
            ELSE NULL::text
        END,
        CASE
            WHEN x.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || x.bank_charges
            ELSE NULL::text
        END, x.notes) AS description,
    x.approval_status::text AS approval_status,
    x.created_by,
    x.created_at,
    false AS restricted
   FROM general_expenses x
     JOIN expense_types et ON et.id = x.expense_type_id
UNION ALL
 SELECT 'CUSTODY'::text AS type,
    c.id,
    c.custody_no AS ref,
    c.issue_date AS operation_date,
    c.currency::text AS currency,
    (c.amount + c.extra_amount - c.returned_amount + c.bank_charges)::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    c.source_account_id AS from_account_id,
    NULL::integer AS to_account_id,
    COALESCE(ae.full_name, cl.full_name, b.name,
        CASE c.holder_type
            WHEN 'WAY_OUT'::"CustodyHolder" THEN 'معاملة دولاري'::text
            WHEN 'BANK_TRANSFER'::"CustodyHolder" THEN 'تحويل بنكي'::text
            ELSE NULL::text
        END) AS counterparty,
    sh.file_no,
    concat_ws(' · '::text,
        CASE
            WHEN c.direct_transfer THEN concat_ws(' · '::text, ( SELECT tp.name
               FROM transfer_purposes tp
              WHERE tp.id = c.purpose_id), ( SELECT 'إيصال '::text || string_agg(ci.receipt_no, '، '::text ORDER BY ci.line_no)
               FROM custody_items ci
              WHERE ci.custody_id = c.id AND ci.receipt_no IS NOT NULL), ( SELECT 'فيزا المندوب '::text || r.name
               FROM beneficiaries r
              WHERE r.id = c.rep_id))
            WHEN c.settlement_id IS NOT NULL THEN ('اتصرف '::text || c.amount) || '، اتصفّت مع تصفية الشحنة'::text
            WHEN c.status = 'SETTLED'::"CustodyStatus" THEN (((((('اتصرف '::text || c.amount) || '، اتصفّت: مصروف '::text) || c.spent_amount) || '، مرتجع '::text) || c.returned_amount) ||
            CASE
                WHEN c.extra_amount > 0::numeric THEN '، زيادة '::text || c.extra_amount
                ELSE ''::text
            END) ||
            CASE
                WHEN c.kept_amount > 0::numeric THEN '، في حساب المستخلص يُخصم من أتعابه '::text || c.kept_amount
                ELSE ''::text
            END
            ELSE 'مفتوحة'::text
        END,
        CASE
            WHEN c.transfer_ref IS NOT NULL THEN
            CASE c.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || c.transfer_ref
            ELSE NULL::text
        END,
        CASE
            WHEN c.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || c.bank_charges
            ELSE NULL::text
        END, c.notes) AS description,
    c.approval_status::text AS approval_status,
    c.created_by,
    c.created_at,
    false AS restricted
   FROM custodies c
     JOIN shipments sh ON sh.id = c.shipment_id
     LEFT JOIN employees ae ON ae.id = c.agent_employee_id
     LEFT JOIN clearers cl ON cl.id = c.clearer_id
     LEFT JOIN beneficiaries b ON b.id = c.beneficiary_id
  WHERE NOT c.prior
UNION ALL
 SELECT 'FEE_PAYMENT'::text AS type,
    p.id,
    'FP-'::text || p.id AS ref,
    p.payment_date AS operation_date,
    p.currency::text AS currency,
    (p.amount + p.bank_charges)::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    p.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    COALESCE(b.name, cl.full_name) AS counterparty,
    sh.file_no,
    concat_ws(' · '::text, 'سداد للمستخلص '::text || cl.full_name,
        CASE
            WHEN p.transfer_ref IS NOT NULL THEN
            CASE p.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || p.transfer_ref
            ELSE NULL::text
        END,
        CASE
            WHEN p.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || p.bank_charges
            ELSE NULL::text
        END, p.notes) AS description,
    p.approval_status::text AS approval_status,
    p.created_by,
    p.created_at,
    false AS restricted
   FROM clearer_fee_payments p
     JOIN clearers cl ON cl.id = p.clearer_id
     LEFT JOIN clearer_fees f ON f.id = p.fee_id
     LEFT JOIN shipments sh ON sh.id = f.shipment_id
     LEFT JOIN beneficiaries b ON b.id = p.beneficiary_id
UNION ALL
 SELECT 'COLLECTION'::text AS type,
    c.id,
    'CL-'::text || c.id AS ref,
    c.collection_date AS operation_date,
    c.currency::text AS currency,
    c.amount,
    'IN'::text AS flow,
    NULL::integer AS from_account_id,
    c.account_id AS to_account_id,
    k.name AS counterparty,
    sh.file_no,
    concat_ws(' · '::text,
        CASE c.method::text
            WHEN 'CASH'::text THEN 'نقدي'::text
            WHEN 'CHEQUE'::text THEN 'شيك'::text || COALESCE(' '::text || c.cheque_no, ''::text)
            ELSE 'تحويل'::text
        END, c.reference, c.notes) AS description,
    c.approval_status::text AS approval_status,
    c.created_by,
    c.created_at,
    false AS restricted
   FROM collections c
     JOIN clients k ON k.id = c.client_id
     LEFT JOIN shipments sh ON sh.id = c.shipment_id
UNION ALL
 SELECT 'PARTY'::text AS type,
    p.id,
    'PM-'::text || p.id AS ref,
    p.movement_date AS operation_date,
    p.currency::text AS currency,
        CASE
            WHEN p.direction = 'OUT'::"MoneyDirection" THEN p.amount + p.bank_charges
            ELSE p.amount
        END::numeric(14,2) AS amount,
    p.direction::text AS flow,
        CASE
            WHEN p.direction = 'OUT'::"MoneyDirection" THEN p.account_id
            ELSE NULL::integer
        END AS from_account_id,
        CASE
            WHEN p.direction = 'IN'::"MoneyDirection" THEN p.account_id
            ELSE NULL::integer
        END AS to_account_id,
    ip.name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text,
        CASE p.kind
            WHEN 'FUNDING'::"PartyMovementKind" THEN 'تغذية'::text
            WHEN 'PAYMENT'::"PartyMovementKind" THEN 'صرف'::text
            ELSE 'سداد مديونيات مشتركة'::text
        END, p.payee, ( SELECT 'على '::text || pa.name
           FROM money_accounts pa
          WHERE pa.id = p.personal_account_id), ( SELECT 'على '::text || b.bank_name
           FROM beneficiaries b
          WHERE b.id = p.beneficiary_id),
        CASE
            WHEN p.reference IS NOT NULL THEN
            CASE p.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                WHEN 'TRANSFER'::"BankPaymentMethod" THEN 'تحويل '::text
                ELSE 'مرجع '::text
            END || p.reference
            ELSE NULL::text
        END,
        CASE
            WHEN p.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || p.bank_charges
            ELSE NULL::text
        END, p.notes) AS description,
    p.approval_status::text AS approval_status,
    p.created_by,
    p.created_at,
    false AS restricted
   FROM party_movements p
     JOIN internal_parties ip ON ip.id = p.party_id
UNION ALL
 SELECT 'ASSET'::text AS type,
    t.id,
    'AT-'::text || t.id AS ref,
    t.tx_date AS operation_date,
    'EGP'::text AS currency,
    (t.amount +
        CASE
            WHEN t.kind = 'PURCHASE'::"AssetTransactionKind" THEN t.bank_charges
            ELSE 0::numeric
        END)::numeric(14,2) AS amount,
        CASE
            WHEN t.kind = 'PURCHASE'::"AssetTransactionKind" THEN 'OUT'::text
            ELSE 'IN'::text
        END AS flow,
        CASE
            WHEN t.kind = 'PURCHASE'::"AssetTransactionKind" THEN t.account_id
            ELSE NULL::integer
        END AS from_account_id,
        CASE
            WHEN t.kind = 'SALE'::"AssetTransactionKind" THEN t.account_id
            ELSE NULL::integer
        END AS to_account_id,
    t.party AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text,
        CASE t.kind
            WHEN 'PURCHASE'::"AssetTransactionKind" THEN 'شراء أصل'::text
            ELSE 'بيع أصل'::text
        END, fa.asset_no, fa.name,
        CASE
            WHEN t.invoice_no IS NOT NULL THEN 'فاتورة '::text || t.invoice_no
            ELSE NULL::text
        END,
        CASE
            WHEN t.reference IS NOT NULL THEN 'مرجع '::text || t.reference
            ELSE NULL::text
        END,
        CASE
            WHEN t.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || t.bank_charges
            ELSE NULL::text
        END, t.notes) AS description,
    t.approval_status::text AS approval_status,
    t.created_by,
    t.created_at,
    false AS restricted
   FROM asset_transactions t
     JOIN fixed_assets fa ON fa.id = t.asset_id
  WHERE t.kind <> 'SCRAP'::"AssetTransactionKind"
UNION ALL
 SELECT 'TRANSPORT'::text AS type,
    p.id,
    'TP-'::text || p.id AS ref,
    p.payment_date AS operation_date,
    a.currency::text AS currency,
    (p.amount + p.bank_charges)::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    p.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    ts.name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, 'صرف لمورد النقل',
        CASE
            WHEN p.reference IS NOT NULL THEN
            CASE p.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || p.reference
            ELSE NULL::text
        END,
        CASE
            WHEN p.bank_charges > 0::numeric THEN 'مصاريف بنكية '::text || p.bank_charges
            ELSE NULL::text
        END, p.notes) AS description,
    p.approval_status::text AS approval_status,
    p.created_by,
    p.created_at,
    false AS restricted
   FROM transport_payments p
     JOIN transport_suppliers ts ON ts.id = p.supplier_id
     JOIN money_accounts a ON a.id = p.account_id;
