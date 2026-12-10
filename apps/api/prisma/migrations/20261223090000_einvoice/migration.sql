-- CreateEnum
CREATE TYPE "EtaStatus" AS ENUM ('SUBMITTED', 'VALID', 'INVALID', 'REJECTED', 'CANCELLED');

-- AlterTable
ALTER TABLE "factories" ADD COLUMN     "eta_building_number" TEXT,
ADD COLUMN     "eta_city" TEXT,
ADD COLUMN     "eta_governorate" TEXT,
ADD COLUMN     "eta_street" TEXT;

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "eta_error" TEXT,
ADD COLUMN     "eta_long_id" TEXT,
ADD COLUMN     "eta_status" "EtaStatus",
ADD COLUMN     "eta_submission_id" TEXT,
ADD COLUMN     "eta_submitted_at" TIMESTAMP(3),
ADD COLUMN     "eta_uuid" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "invoices_eta_uuid_key" ON "invoices"("eta_uuid");
