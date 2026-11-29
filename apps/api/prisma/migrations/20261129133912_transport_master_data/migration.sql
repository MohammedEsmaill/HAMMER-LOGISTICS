-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "demurrage_rate" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "factories" ADD COLUMN     "contact_mobile" TEXT,
ADD COLUMN     "contact_name" TEXT,
ADD COLUMN     "unloading_from" TEXT,
ADD COLUMN     "unloading_to" TEXT,
ADD COLUMN     "zone_id" INTEGER;

-- AlterTable
ALTER TABLE "ports" ADD COLUMN     "transport_group" TEXT;

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "transport_supplier_id" INTEGER;

-- CreateTable
CREATE TABLE "zones" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_suppliers" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_rules" (
    "id" SERIAL NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "direction" "Direction",
    "mode" "ShipmentMode",
    "load_type" "LoadType",
    "port_group" TEXT,
    "supplier_id" INTEGER NOT NULL,

    CONSTRAINT "transport_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "zones_name_key" ON "zones"("name");

-- CreateIndex
CREATE UNIQUE INDEX "transport_suppliers_name_key" ON "transport_suppliers"("name");

-- AddForeignKey
ALTER TABLE "factories" ADD CONSTRAINT "factories_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_transport_supplier_id_fkey" FOREIGN KEY ("transport_supplier_id") REFERENCES "transport_suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_rules" ADD CONSTRAINT "transport_rules_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "transport_suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Abu Qir, one of Alexandria's ports
INSERT INTO "ports" ("name", "kind", "country_id", "is_egyptian")
SELECT 'ABU QIR', 'SEA', c."id", true FROM "countries" c WHERE c."code" = 'EG'
ON CONFLICT ("kind", "name") DO NOTHING;

-- the trucking groups of the Egyptian sea ports
UPDATE "ports" SET "transport_group" = 'الإسكندرية' WHERE "kind" = 'SEA' AND "name" IN ('ALEXANDRIA', 'EL DEKHEILA', 'ABU QIR');
UPDATE "ports" SET "transport_group" = 'السخنة' WHERE "kind" = 'SEA' AND "name" = 'SOKHNA';
UPDATE "ports" SET "transport_group" = 'دمياط' WHERE "kind" = 'SEA' AND "name" = 'DAMIETTA';
UPDATE "ports" SET "transport_group" = 'بورسعيد' WHERE "kind" = 'SEA' AND "name" IN ('PORT SAID', 'EAST PORT SAID');

INSERT INTO "zones" ("name") VALUES
  ('العبور'), ('العاشر من رمضان'), ('بورسعيد'), ('الإسماعيلية'), ('القاهرة'),
  ('شبرا الخيمة'), ('الإسكندرية'), ('الصفا مول 113'), ('ميدان الزراعه')
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "transport_suppliers" ("name") VALUES
  ('HAMMER LINE TRANSPORT'), ('EL_HAZZ TRANSPORT'), ('ELBAYER TRANSPORT'), ('ELNADA TRANSPORT'), ('SPEED TRANSPORT')
ON CONFLICT ("name") DO NOTHING;

-- which supplier trucks what: the first rule that matches
INSERT INTO "transport_rules" ("sort_order", "direction", "mode", "load_type", "port_group", "supplier_id")
SELECT r.o, r.d::"Direction", r.m::"ShipmentMode", r.l::"LoadType", r.g, s."id"
  FROM (VALUES
    (1, 'IMPORT', 'SEA', 'FCL', 'الإسكندرية', 'HAMMER LINE TRANSPORT'),
    (2, 'IMPORT', 'SEA', 'LCL', 'الإسكندرية', 'EL_HAZZ TRANSPORT'),
    (3, NULL, NULL, NULL, 'السخنة', 'ELBAYER TRANSPORT'),
    (4, NULL, NULL, NULL, 'دمياط', 'ELNADA TRANSPORT'),
    (5, NULL, NULL, NULL, 'بورسعيد', 'SPEED TRANSPORT')
  ) r(o, d, m, l, g, n)
  JOIN "transport_suppliers" s ON s."name" = r.n
 WHERE NOT EXISTS (SELECT 1 FROM "transport_rules");
