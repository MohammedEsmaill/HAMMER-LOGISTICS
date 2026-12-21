-- إكراميات الصرف: the permit clearer's tips by item, on any shipment, the company's cost
-- CreateEnum
CREATE TYPE "PermitCopyKind" AS ENUM ('COPY', 'TIPS');

-- AlterTable
ALTER TABLE "permit_copies" ADD COLUMN     "kind" "PermitCopyKind" NOT NULL DEFAULT 'COPY';

-- CreateTable
CREATE TABLE "release_tip_items" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "release_tip_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permit_tip_lines" (
    "id" SERIAL NOT NULL,
    "permit_copy_id" INTEGER NOT NULL,
    "item_id" INTEGER NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "line_no" INTEGER NOT NULL,

    CONSTRAINT "permit_tip_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "release_tip_items_name_key" ON "release_tip_items"("name");

-- CreateIndex
CREATE INDEX "permit_tip_lines_permit_copy_id_idx" ON "permit_tip_lines"("permit_copy_id");

-- CreateIndex
CREATE INDEX "permit_tip_lines_item_id_idx" ON "permit_tip_lines"("item_id");

-- AddForeignKey
ALTER TABLE "permit_tip_lines" ADD CONSTRAINT "permit_tip_lines_permit_copy_id_fkey" FOREIGN KEY ("permit_copy_id") REFERENCES "permit_copies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permit_tip_lines" ADD CONSTRAINT "permit_tip_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "release_tip_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- a copy has a price; إكراميات الصرف have none, only their tips (more than nothing)
ALTER TABLE "permit_copies" DROP CONSTRAINT "permit_copies_amounts_check";
ALTER TABLE "permit_copies" ADD CONSTRAINT "permit_copies_amounts_check" CHECK (
  ("kind" = 'COPY' AND "amount" > 0 AND "tip" >= 0)
  OR ("kind" = 'TIPS' AND "amount" = 0 AND "tip" > 0 AND "reference" IS NULL));
ALTER TABLE "permit_tip_lines" ADD CONSTRAINT "permit_tip_lines_amount_check" CHECK ("amount" > 0);

