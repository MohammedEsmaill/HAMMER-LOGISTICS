-- The office keeps no transfer reference: a payment from a bank no longer needs one, and
-- a cheque's number is optional. A reference given is still kept (and only for a bank).
ALTER TABLE "transfers" DROP CONSTRAINT "transfers_payment_reference";
ALTER TABLE "custodies" DROP CONSTRAINT "custodies_payment_reference";
ALTER TABLE "clearer_fee_payments" DROP CONSTRAINT "clearer_fee_payments_payment_reference";
ALTER TABLE "party_movements" DROP CONSTRAINT "party_movements_payment_reference";

ALTER TABLE "general_expenses" DROP CONSTRAINT "general_expenses_payment_reference";
ALTER TABLE "general_expenses" ADD CONSTRAINT "general_expenses_payment_reference"
  CHECK ("reference" IS NULL OR "payment_method" IS NOT NULL);

ALTER TABLE "custodies" DROP CONSTRAINT "custodies_extra_reference";
ALTER TABLE "custodies" ADD CONSTRAINT "custodies_extra_reference"
  CHECK ("extra_reference" IS NULL OR "extra_payment_method" IS NOT NULL);

ALTER TABLE "salary_payments" DROP CONSTRAINT "salary_payments_method";
ALTER TABLE "salary_payments" ADD CONSTRAINT "salary_payments_method"
  CHECK ("payment_method" IS NULL OR "payment_method" = 'TRANSFER');

ALTER TABLE "employee_advances" DROP CONSTRAINT "employee_advances_method";
ALTER TABLE "employee_advances" ADD CONSTRAINT "employee_advances_method"
  CHECK ("payment_method" IS NULL OR "payment_method" = 'TRANSFER');
