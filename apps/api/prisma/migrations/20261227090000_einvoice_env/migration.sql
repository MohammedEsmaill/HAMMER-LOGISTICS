-- AlterTable
ALTER TABLE "invoice_adjustments" ADD COLUMN     "eta_env" TEXT;

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "eta_env" TEXT;

-- What was sent before went to the test portal: the real one takes signed invoices only,
-- and no signing service has worked yet
UPDATE "invoices" SET "eta_env" = 'preprod' WHERE "eta_submitted_at" IS NOT NULL;
UPDATE "invoice_adjustments" SET "eta_env" = 'preprod' WHERE "eta_submitted_at" IS NOT NULL;
