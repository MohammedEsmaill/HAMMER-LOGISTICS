-- Dec 2026: a shipment with no inspection (معاينة) skips its date before the last stage
ALTER TABLE "shipments" ADD COLUMN "no_inspection" BOOLEAN NOT NULL DEFAULT false;
