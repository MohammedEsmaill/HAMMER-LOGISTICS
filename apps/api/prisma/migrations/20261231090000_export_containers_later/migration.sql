-- A sea export is registered before its containers are assigned: none yet, or an FCL
-- container without its number (both completed before «تم تسليم الحاويات للميناء")
ALTER TABLE "shipments" DROP CONSTRAINT "shipments_containers";
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_containers" CHECK (
  ("mode" = 'SEA' AND "load_type" IS NOT NULL
     AND ("containers_count" BETWEEN 1 AND 10 OR ("direction" = 'EXPORT' AND "containers_count" = 0))
     AND ("load_type" <> 'LCL' OR "containers_count" <= 1))
  OR ("mode" <> 'SEA' AND "load_type" IS NULL AND "containers_count" IS NULL));

ALTER TABLE "shipment_containers" DROP CONSTRAINT "shipment_containers_number";
