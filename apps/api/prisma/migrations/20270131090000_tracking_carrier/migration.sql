-- a forwarder (NVOCC): its own bill is not tracked on a line's page
ALTER TABLE "carriers" ADD COLUMN "is_forwarder" BOOLEAN NOT NULL DEFAULT false;

-- the line that carries a forwarder's shipment, who named it and when
ALTER TABLE "shipments" ADD COLUMN "tracking_carrier_id" INTEGER,
ADD COLUMN "tracking_carrier_at" TIMESTAMP(3),
ADD COLUMN "tracking_carrier_by_id" INTEGER;

ALTER TABLE "shipments" ADD CONSTRAINT "shipments_tracking_carrier_id_fkey" FOREIGN KEY ("tracking_carrier_id") REFERENCES "carriers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_tracking_carrier_by_id_fkey" FOREIGN KEY ("tracking_carrier_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- the forwarders known so far (the lookups correct the list)
UPDATE "carriers" SET "is_forwarder" = true
WHERE "kind" = 'SEA' AND "name" IN (
  'ALTUN', 'EFS', 'KITA LOGISTICS', 'KITA', 'MCL', 'MCL CONSOLIDATION', 'MLH', 'STAR CONCORD',
  'UNIFREIGHT', 'EL FATTH', 'SEA GLORY', 'TRANSMAR', 'B&G', 'SACO', 'SACCO'
);
