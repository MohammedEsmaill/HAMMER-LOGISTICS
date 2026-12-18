-- Offices and departments (the CEO's office, the buffet …): who answers for each, who
-- works in it, and the fixed assets in it. New asset kinds beyond computers, and a
-- services department for the buffet and office workers.
ALTER TYPE "Department" ADD VALUE IF NOT EXISTS 'SERVICES';
ALTER TYPE "AssetCategory" ADD VALUE IF NOT EXISTS 'FURNITURE' BEFORE 'OTHER';
ALTER TYPE "AssetCategory" ADD VALUE IF NOT EXISTS 'AIR_CONDITIONER' BEFORE 'OTHER';
ALTER TYPE "AssetCategory" ADD VALUE IF NOT EXISTS 'APPLIANCE' BEFORE 'OTHER';
ALTER TYPE "AssetCategory" ADD VALUE IF NOT EXISTS 'SCREEN' BEFORE 'OTHER';
ALTER TYPE "AssetCategory" ADD VALUE IF NOT EXISTS 'PHONE' BEFORE 'OTHER';

CREATE TABLE "offices" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "manager_employee_id" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "offices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "offices_name_key" ON "offices"("name");
ALTER TABLE "offices" ADD CONSTRAINT "offices_manager_employee_id_fkey" FOREIGN KEY ("manager_employee_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "employees" ADD COLUMN "office_id" INTEGER;
ALTER TABLE "employees" ADD CONSTRAINT "employees_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "fixed_assets" ADD COLUMN "office_id" INTEGER;
ALTER TABLE "fixed_assets" ADD CONSTRAINT "fixed_assets_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "fixed_assets_office_id_idx" ON "fixed_assets"("office_id");
