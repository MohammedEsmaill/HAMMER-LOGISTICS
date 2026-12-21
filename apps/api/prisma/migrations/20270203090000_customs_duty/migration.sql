-- رسوم مدفوعة النافذة الموحدة: the customs duties paid on the single window, once per shipment
ALTER TYPE "CustodyHolder" ADD VALUE 'CUSTOMS_DUTY';

-- paid by bank, it carries the transfer's number (compared as text: the new value is
-- not usable in the transaction that adds it)
ALTER TABLE "custodies" DROP CONSTRAINT "custodies_transfer_ref";
ALTER TABLE "custodies"
  ADD CONSTRAINT "custodies_transfer_ref" CHECK ("transfer_ref" IS NULL OR "holder_type"::text IN ('BANK_TRANSFER', 'CLEARER', 'CUSTOMS_DUTY'));
