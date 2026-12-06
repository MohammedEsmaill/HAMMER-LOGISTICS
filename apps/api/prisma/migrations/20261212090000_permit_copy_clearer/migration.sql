-- CreateEnum
CREATE TYPE "ClearerPaymentKind" AS ENUM ('PAYMENT', 'CUSTODY');

-- AlterTable
ALTER TABLE "clearer_fee_payments" ADD COLUMN     "kind" "ClearerPaymentKind" NOT NULL DEFAULT 'PAYMENT';

-- AlterTable
ALTER TABLE "clearers" ADD COLUMN     "permit_copies_only" BOOLEAN NOT NULL DEFAULT false;

