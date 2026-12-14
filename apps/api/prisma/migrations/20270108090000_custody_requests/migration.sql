-- «طلب عهدة»: the operation team asks for a clearer's custody from a shipment; the general
-- auditor gives it (or sends it to the treasury) or refuses it.

-- CreateEnum
CREATE TYPE "CustodyRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID', 'REJECTED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "InboxKind" ADD VALUE 'CUSTODY_REQUEST';

-- CreateTable
CREATE TABLE "custody_requests" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "clearer_id" INTEGER NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "CustodyRequestStatus" NOT NULL DEFAULT 'PENDING',
    "approved_amount" DECIMAL(14,2),
    "source_account_id" INTEGER,
    "beneficiary_id" INTEGER,
    "review_note" TEXT,
    "rejection_reason" TEXT,
    "requested_by" INTEGER NOT NULL,
    "reviewed_by" INTEGER,
    "reviewed_at" TIMESTAMP(3),
    "custody_id" INTEGER,
    "paid_by" INTEGER,
    "paid_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "custody_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "custody_requests_custody_id_key" ON "custody_requests"("custody_id");

-- CreateIndex
CREATE INDEX "custody_requests_status_idx" ON "custody_requests"("status");

-- CreateIndex
CREATE INDEX "custody_requests_shipment_id_idx" ON "custody_requests"("shipment_id");

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_clearer_id_fkey" FOREIGN KEY ("clearer_id") REFERENCES "clearers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_source_account_id_fkey" FOREIGN KEY ("source_account_id") REFERENCES "money_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "beneficiaries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_paid_by_fkey" FOREIGN KEY ("paid_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_custody_id_fkey" FOREIGN KEY ("custody_id") REFERENCES "custodies"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_approved_positive" CHECK ("approved_amount" IS NULL OR "approved_amount" > 0);
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_reason" CHECK (length(btrim("reason")) >= 3);
-- given: on a custody
ALTER TABLE "custody_requests" ADD CONSTRAINT "custody_requests_paid" CHECK (("status" = 'PAID') = ("custody_id" IS NOT NULL));
-- one waiting request per shipment
CREATE UNIQUE INDEX "custody_requests_one_open" ON "custody_requests"("shipment_id") WHERE "status" IN ('PENDING', 'APPROVED');
