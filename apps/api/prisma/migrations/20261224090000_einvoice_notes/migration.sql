-- AlterTable
ALTER TABLE "invoice_adjustments" ADD COLUMN     "eta_error" TEXT,
ADD COLUMN     "eta_long_id" TEXT,
ADD COLUMN     "eta_no" TEXT,
ADD COLUMN     "eta_status" "EtaStatus",
ADD COLUMN     "eta_submission_id" TEXT,
ADD COLUMN     "eta_submitted_at" TIMESTAMP(3),
ADD COLUMN     "eta_uuid" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "invoice_adjustments_eta_uuid_key" ON "invoice_adjustments"("eta_uuid");
