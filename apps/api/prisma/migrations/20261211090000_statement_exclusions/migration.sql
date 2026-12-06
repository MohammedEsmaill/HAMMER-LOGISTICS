-- CreateTable
CREATE TABLE "statement_exclusions" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "ref_id" INTEGER NOT NULL,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statement_exclusions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "statement_exclusions_shipment_id_idx" ON "statement_exclusions"("shipment_id");

-- CreateIndex
CREATE UNIQUE INDEX "statement_exclusions_source_ref_id_key" ON "statement_exclusions"("source", "ref_id");

-- AddForeignKey
ALTER TABLE "statement_exclusions" ADD CONSTRAINT "statement_exclusions_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_exclusions" ADD CONSTRAINT "statement_exclusions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

