-- A shipment's bills beyond its MB/L and H/BL (another house bill, or the suppliers' own)
-- CreateEnum
CREATE TYPE "BillKind" AS ENUM ('HBL', 'MBL');

-- CreateTable
CREATE TABLE "shipment_extra_bills" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "seq" INTEGER NOT NULL,
    "kind" "BillKind" NOT NULL,
    "number" TEXT NOT NULL,

    CONSTRAINT "shipment_extra_bills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shipment_extra_bills_shipment_id_idx" ON "shipment_extra_bills"("shipment_id");

-- AddForeignKey
ALTER TABLE "shipment_extra_bills" ADD CONSTRAINT "shipment_extra_bills_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
