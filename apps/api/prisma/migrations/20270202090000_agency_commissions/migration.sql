-- عمولات التوكيلات: each group's, on every collected permit, owed until a general expense pays it
-- CreateEnum
CREATE TYPE "CommissionGroup" AS ENUM ('HAMMER', 'WAY_OUT');



-- CreateTable
CREATE TABLE "agency_commissions" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "group" "CommissionGroup" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "permit_date" DATE NOT NULL,
    "expense_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agency_commissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agency_commissions_group_expense_id_idx" ON "agency_commissions"("group", "expense_id");

-- CreateIndex
CREATE UNIQUE INDEX "agency_commissions_shipment_id_group_key" ON "agency_commissions"("shipment_id", "group");

-- AddForeignKey
ALTER TABLE "agency_commissions" ADD CONSTRAINT "agency_commissions_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agency_commissions" ADD CONSTRAINT "agency_commissions_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "general_expenses"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- the item the commissions are paid on
INSERT INTO "expense_types" ("name", "scope", "category")
SELECT 'عمولات', 'GENERAL', 'GENERAL_EXPENSES'
 WHERE NOT EXISTS (SELECT 1 FROM "expense_types" WHERE "scope" = 'GENERAL' AND "name" = 'عمولات');
