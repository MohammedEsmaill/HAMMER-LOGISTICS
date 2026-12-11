-- AlterEnum
ALTER TYPE "InboxKind" ADD VALUE 'RECEIPT_PENDING';

-- AlterTable
ALTER TABLE "card_payments" ADD COLUMN     "receipt_held" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receipt_held_at" TIMESTAMP(3),
ADD COLUMN     "receipt_held_by" INTEGER;

-- AlterTable
ALTER TABLE "custody_items" ADD COLUMN     "receipt_held" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receipt_held_at" TIMESTAMP(3),
ADD COLUMN     "receipt_held_by" INTEGER;

-- AlterTable
ALTER TABLE "general_expenses" ADD COLUMN     "receipt_held" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receipt_held_at" TIMESTAMP(3),
ADD COLUMN     "receipt_held_by" INTEGER;

-- AlterTable
ALTER TABLE "permit_copies" ADD COLUMN     "receipt_held" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receipt_held_at" TIMESTAMP(3),
ADD COLUMN     "receipt_held_by" INTEGER;

-- AlterTable
ALTER TABLE "transport_claim_items" ADD COLUMN     "receipt_held" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receipt_held_at" TIMESTAMP(3),
ADD COLUMN     "receipt_held_by" INTEGER;

