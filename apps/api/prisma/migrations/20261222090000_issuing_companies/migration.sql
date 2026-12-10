-- AlterTable
ALTER TABLE "factories" ADD COLUMN     "issuing_company_id" INTEGER;

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "issuing_company_id" INTEGER;

-- CreateTable
CREATE TABLE "issuing_companies" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "cr_number" TEXT NOT NULL DEFAULT '',
    "tax_number" TEXT NOT NULL DEFAULT '',
    "eta_name" TEXT NOT NULL DEFAULT '',
    "activity_code" TEXT NOT NULL DEFAULT '',
    "governorate" TEXT NOT NULL DEFAULT '',
    "region_city" TEXT NOT NULL DEFAULT '',
    "street" TEXT NOT NULL DEFAULT '',
    "building_number" TEXT NOT NULL DEFAULT '',
    "branch_id" TEXT NOT NULL DEFAULT '0',
    "clearance_item_code" TEXT NOT NULL DEFAULT '',
    "trucking_item_code" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "issuing_companies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "issuing_companies_name_key" ON "issuing_companies"("name");

-- AddForeignKey
ALTER TABLE "factories" ADD CONSTRAINT "factories_issuing_company_id_fkey" FOREIGN KEY ("issuing_company_id") REFERENCES "issuing_companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_issuing_company_id_fkey" FOREIGN KEY ("issuing_company_id") REFERENCES "issuing_companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
