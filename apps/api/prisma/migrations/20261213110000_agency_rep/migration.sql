-- A transfer to a shipping line may be paid through the agencies' representative's visa:
-- the representative is kept by name only, like an agency
ALTER TYPE "BeneficiaryKind" ADD VALUE 'AGENCY_REP' AFTER 'SHIPPING_AGENCY';

ALTER TABLE "custodies" ADD COLUMN "rep_id" INTEGER;
ALTER TABLE "custodies" ADD CONSTRAINT "custodies_rep_id_fkey" FOREIGN KEY ("rep_id") REFERENCES "beneficiaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "custodies" ADD CONSTRAINT "custodies_rep" CHECK ("rep_id" IS NULL OR "direct_transfer");

-- the journal names him
CREATE OR REPLACE VIEW "journal_v" AS
SELECT 'TRANSFER'::text AS type,
    t.id,
    ('TR-'::text || t.id) AS ref,
    t.transfer_date AS operation_date,
    (t.currency)::text AS currency,
    t.amount,
    'MOVE'::text AS flow,
    t.from_account_id,
    t.to_account_id,
    NULL::text AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text,
        CASE
            WHEN (t.cheque_no IS NOT NULL) THEN (
            CASE t.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || t.cheque_no)
            ELSE NULL::text
        END,
        CASE
            WHEN (t.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || t.bank_charges)
            ELSE NULL::text
        END, t.notes) AS description,
    (t.approval_status)::text AS approval_status,
    t.created_by,
    t.created_at,
    false AS restricted
   FROM transfers t
UNION ALL
 SELECT 'OTHER'::text AS type,
    o.id,
    ('OM-'::text || o.id) AS ref,
    o.movement_date AS operation_date,
    (a.currency)::text AS currency,
    o.amount,
    (o.direction)::text AS flow,
        CASE
            WHEN (o.direction = 'OUT'::"MoneyDirection") THEN o.account_id
            ELSE NULL::integer
        END AS from_account_id,
        CASE
            WHEN (o.direction = 'IN'::"MoneyDirection") THEN o.account_id
            ELSE NULL::integer
        END AS to_account_id,
    NULL::text AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text,
        CASE o.kind
            WHEN 'FUNDING'::"OtherMovementKind" THEN 'تمويل'::text
            WHEN 'BANK_CHARGES'::"OtherMovementKind" THEN 'مصاريف بنكية'::text
            ELSE 'تسوية'::text
        END, o.reason) AS description,
    (o.approval_status)::text AS approval_status,
    o.created_by,
    o.created_at,
    false AS restricted
   FROM (other_movements o
     JOIN money_accounts a ON ((a.id = o.account_id)))
UNION ALL
 SELECT 'SALARY'::text AS type,
    s.id,
    ('SL-'::text || s.id) AS ref,
    s.payment_date AS operation_date,
    (s.currency)::text AS currency,
    s.net AS amount,
    'OUT'::text AS flow,
    s.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    e.full_name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, ('مرتب '::text || to_char((s.salary_month)::timestamp with time zone, 'YYYY-MM'::text)), ('تحويل '::text || s.reference), s.notes) AS description,
    (s.approval_status)::text AS approval_status,
    s.created_by,
    s.created_at,
    true AS restricted
   FROM (salary_payments s
     JOIN employees e ON ((e.id = s.employee_id)))
UNION ALL
 SELECT 'ADVANCE'::text AS type,
    v.id,
    ('AD-'::text || v.id) AS ref,
    v.advance_date AS operation_date,
    (v.currency)::text AS currency,
    v.amount,
    'OUT'::text AS flow,
    v.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    e.full_name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, 'سلفة', ('تحويل '::text || v.reference), v.notes) AS description,
    (v.approval_status)::text AS approval_status,
    v.created_by,
    v.created_at,
    true AS restricted
   FROM (employee_advances v
     JOIN employees e ON ((e.id = v.employee_id)))
UNION ALL
 SELECT 'EXPENSE'::text AS type,
    x.id,
    ('EX-'::text || x.id) AS ref,
    x.expense_date AS operation_date,
    (x.currency)::text AS currency,
    ((x.amount + x.bank_charges))::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    x.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    x.payee AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, et.name, ('إيصال '::text || x.receipt_no),
        CASE
            WHEN (x.reference IS NOT NULL) THEN (
            CASE x.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || x.reference)
            ELSE NULL::text
        END,
        CASE
            WHEN (x.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || x.bank_charges)
            ELSE NULL::text
        END, x.notes) AS description,
    (x.approval_status)::text AS approval_status,
    x.created_by,
    x.created_at,
    false AS restricted
   FROM (general_expenses x
     JOIN expense_types et ON ((et.id = x.expense_type_id)))
UNION ALL
 SELECT 'CUSTODY'::text AS type,
    c.id,
    c.custody_no AS ref,
    c.issue_date AS operation_date,
    (c.currency)::text AS currency,
    ((((c.amount + c.extra_amount) - c.returned_amount) + c.bank_charges))::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    c.source_account_id AS from_account_id,
    NULL::integer AS to_account_id,
    COALESCE(ae.full_name, cl.full_name, b.name,
        CASE c.holder_type
            WHEN 'WAY_OUT'::"CustodyHolder" THEN 'إيداع دولاري'::text
            WHEN 'BANK_TRANSFER'::"CustodyHolder" THEN 'تحويل بنكي'::text
            ELSE NULL::text
        END) AS counterparty,
    sh.file_no,
    concat_ws(' · '::text,
        CASE
            WHEN c.direct_transfer THEN concat_ws(' · '::text,
            CASE c.purpose
                WHEN 'UNLOADING'::"CustodyPurpose" THEN 'تفريغ'::text
                WHEN 'DO_AMENDMENT'::"CustodyPurpose" THEN 'تعديل إذن'::text
                WHEN 'GUARD'::"CustodyPurpose" THEN 'حراسة'::text
                WHEN 'FINE'::"CustodyPurpose" THEN 'غرامة'::text
                WHEN 'RELEASE'::"CustodyPurpose" THEN 'صرف'::text
                WHEN 'STORAGE'::"CustodyPurpose" THEN 'أرضيات'::text
                WHEN 'CLEARANCE'::"CustodyPurpose" THEN 'تخليص'::text
                ELSE NULL::text
            END, ( SELECT ('إيصال '::text || string_agg(ci.receipt_no, '، '::text ORDER BY ci.line_no))
               FROM custody_items ci
              WHERE ((ci.custody_id = c.id) AND (ci.receipt_no IS NOT NULL))), ( SELECT ('فيزا المندوب '::text || r.name)
               FROM beneficiaries r
              WHERE (r.id = c.rep_id)))
            WHEN (c.settlement_id IS NOT NULL) THEN (('اتصرف '::text || c.amount) || '، اتصفّت مع تصفية الشحنة'::text)
            WHEN (c.status = 'SETTLED'::"CustodyStatus") THEN ((((((('اتصرف '::text || c.amount) || '، اتصفّت: مصروف '::text) || c.spent_amount) || '، مرتجع '::text) || c.returned_amount) ||
            CASE
                WHEN (c.extra_amount > (0)::numeric) THEN ('، زيادة '::text || c.extra_amount)
                ELSE ''::text
            END) ||
            CASE
                WHEN (c.kept_amount > (0)::numeric) THEN ('، في حساب المستخلص يُخصم من أتعابه '::text || c.kept_amount)
                ELSE ''::text
            END)
            ELSE 'مفتوحة'::text
        END,
        CASE
            WHEN (c.transfer_ref IS NOT NULL) THEN (
            CASE c.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || c.transfer_ref)
            ELSE NULL::text
        END,
        CASE
            WHEN (c.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || c.bank_charges)
            ELSE NULL::text
        END, c.notes) AS description,
    (c.approval_status)::text AS approval_status,
    c.created_by,
    c.created_at,
    false AS restricted
   FROM ((((custodies c
     JOIN shipments sh ON ((sh.id = c.shipment_id)))
     LEFT JOIN employees ae ON ((ae.id = c.agent_employee_id)))
     LEFT JOIN clearers cl ON ((cl.id = c.clearer_id)))
     LEFT JOIN beneficiaries b ON ((b.id = c.beneficiary_id)))
  WHERE (NOT c.prior)
UNION ALL
 SELECT 'FEE_PAYMENT'::text AS type,
    p.id,
    ('FP-'::text || p.id) AS ref,
    p.payment_date AS operation_date,
    (p.currency)::text AS currency,
    ((p.amount + p.bank_charges))::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    p.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    COALESCE(b.name, cl.full_name) AS counterparty,
    sh.file_no,
    concat_ws(' · '::text, ('سداد للمستخلص '::text || cl.full_name),
        CASE
            WHEN (p.transfer_ref IS NOT NULL) THEN (
            CASE p.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || p.transfer_ref)
            ELSE NULL::text
        END,
        CASE
            WHEN (p.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || p.bank_charges)
            ELSE NULL::text
        END, p.notes) AS description,
    (p.approval_status)::text AS approval_status,
    p.created_by,
    p.created_at,
    false AS restricted
   FROM ((((clearer_fee_payments p
     JOIN clearers cl ON ((cl.id = p.clearer_id)))
     LEFT JOIN clearer_fees f ON ((f.id = p.fee_id)))
     LEFT JOIN shipments sh ON ((sh.id = f.shipment_id)))
     LEFT JOIN beneficiaries b ON ((b.id = p.beneficiary_id)))
UNION ALL
 SELECT 'COLLECTION'::text AS type,
    c.id,
    ('CL-'::text || c.id) AS ref,
    c.collection_date AS operation_date,
    (c.currency)::text AS currency,
    c.amount,
    'IN'::text AS flow,
    NULL::integer AS from_account_id,
    c.account_id AS to_account_id,
    k.name AS counterparty,
    sh.file_no,
    concat_ws(' · '::text,
        CASE c.method
            WHEN 'CASH'::"CollectionMethod" THEN 'نقدي'::text
            ELSE 'تحويل'::text
        END, c.reference, c.notes) AS description,
    (c.approval_status)::text AS approval_status,
    c.created_by,
    c.created_at,
    false AS restricted
   FROM ((collections c
     JOIN clients k ON ((k.id = c.client_id)))
     LEFT JOIN shipments sh ON ((sh.id = c.shipment_id)))
UNION ALL
 SELECT 'PARTY'::text AS type,
    p.id,
    ('PM-'::text || p.id) AS ref,
    p.movement_date AS operation_date,
    (p.currency)::text AS currency,
    (
        CASE
            WHEN (p.direction = 'OUT'::"MoneyDirection") THEN (p.amount + p.bank_charges)
            ELSE p.amount
        END)::numeric(14,2) AS amount,
    (p.direction)::text AS flow,
        CASE
            WHEN (p.direction = 'OUT'::"MoneyDirection") THEN p.account_id
            ELSE NULL::integer
        END AS from_account_id,
        CASE
            WHEN (p.direction = 'IN'::"MoneyDirection") THEN p.account_id
            ELSE NULL::integer
        END AS to_account_id,
    ip.name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text,
        CASE p.kind
            WHEN 'FUNDING'::"PartyMovementKind" THEN 'تغذية'::text
            WHEN 'PAYMENT'::"PartyMovementKind" THEN 'صرف'::text
            ELSE 'سداد مديونيات مشتركة'::text
        END, p.payee, ( SELECT ('على '::text || pa.name)
           FROM money_accounts pa
          WHERE (pa.id = p.personal_account_id)), ( SELECT ('على '::text || b.bank_name)
           FROM beneficiaries b
          WHERE (b.id = p.beneficiary_id)),
        CASE
            WHEN (p.reference IS NOT NULL) THEN (
            CASE p.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                WHEN 'TRANSFER'::"BankPaymentMethod" THEN 'تحويل '::text
                ELSE 'مرجع '::text
            END || p.reference)
            ELSE NULL::text
        END,
        CASE
            WHEN (p.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || p.bank_charges)
            ELSE NULL::text
        END, p.notes) AS description,
    (p.approval_status)::text AS approval_status,
    p.created_by,
    p.created_at,
    false AS restricted
   FROM (party_movements p
     JOIN internal_parties ip ON ((ip.id = p.party_id)))
UNION ALL
 SELECT 'ASSET'::text AS type,
    t.id,
    ('AT-'::text || t.id) AS ref,
    t.tx_date AS operation_date,
    'EGP'::text AS currency,
    ((t.amount +
        CASE
            WHEN (t.kind = 'PURCHASE'::"AssetTransactionKind") THEN t.bank_charges
            ELSE (0)::numeric
        END))::numeric(14,2) AS amount,
        CASE
            WHEN (t.kind = 'PURCHASE'::"AssetTransactionKind") THEN 'OUT'::text
            ELSE 'IN'::text
        END AS flow,
        CASE
            WHEN (t.kind = 'PURCHASE'::"AssetTransactionKind") THEN t.account_id
            ELSE NULL::integer
        END AS from_account_id,
        CASE
            WHEN (t.kind = 'SALE'::"AssetTransactionKind") THEN t.account_id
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
            WHEN (t.invoice_no IS NOT NULL) THEN ('فاتورة '::text || t.invoice_no)
            ELSE NULL::text
        END,
        CASE
            WHEN (t.reference IS NOT NULL) THEN ('مرجع '::text || t.reference)
            ELSE NULL::text
        END,
        CASE
            WHEN (t.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || t.bank_charges)
            ELSE NULL::text
        END, t.notes) AS description,
    (t.approval_status)::text AS approval_status,
    t.created_by,
    t.created_at,
    false AS restricted
   FROM (asset_transactions t
     JOIN fixed_assets fa ON ((fa.id = t.asset_id)))
  WHERE (t.kind <> 'SCRAP'::"AssetTransactionKind")
UNION ALL
 SELECT 'TRANSPORT'::text AS type,
    p.id,
    ('TP-'::text || p.id) AS ref,
    p.payment_date AS operation_date,
    (a.currency)::text AS currency,
    ((p.amount + p.bank_charges))::numeric(14,2) AS amount,
    'OUT'::text AS flow,
    p.account_id AS from_account_id,
    NULL::integer AS to_account_id,
    ts.name AS counterparty,
    NULL::text AS file_no,
    concat_ws(' · '::text, 'صرف لمورد النقل',
        CASE
            WHEN (p.reference IS NOT NULL) THEN (
            CASE p.payment_method
                WHEN 'CHEQUE'::"BankPaymentMethod" THEN 'شيك '::text
                ELSE 'تحويل '::text
            END || p.reference)
            ELSE NULL::text
        END,
        CASE
            WHEN (p.bank_charges > (0)::numeric) THEN ('مصاريف بنكية '::text || p.bank_charges)
            ELSE NULL::text
        END, p.notes) AS description,
    (p.approval_status)::text AS approval_status,
    p.created_by,
    p.created_at,
    false AS restricted
   FROM ((transport_payments p
     JOIN transport_suppliers ts ON ((ts.id = p.supplier_id)))
     JOIN money_accounts a ON ((a.id = p.account_id)));
