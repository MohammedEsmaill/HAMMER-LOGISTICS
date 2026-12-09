


-- CreateTable
CREATE TABLE "collection_targets" (
    "id" SERIAL NOT NULL,
    "collection_id" INTEGER NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "invoice_id" INTEGER NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "collection_targets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "collection_targets_collection_id_idx" ON "collection_targets"("collection_id");

-- CreateIndex
CREATE INDEX "collection_targets_shipment_id_idx" ON "collection_targets"("shipment_id");

-- AddForeignKey
ALTER TABLE "collection_targets" ADD CONSTRAINT "collection_targets_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_targets" ADD CONSTRAINT "collection_targets_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_targets" ADD CONSTRAINT "collection_targets_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

