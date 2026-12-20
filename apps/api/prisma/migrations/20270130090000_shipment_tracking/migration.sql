-- the line's tracking page: {no} becomes the container or bill number
ALTER TABLE "carriers" ADD COLUMN "tracking_url" TEXT;

-- who set the ETA last, when, and what it was before
ALTER TABLE "shipments" ADD COLUMN "eta_previous" DATE,
ADD COLUMN "eta_updated_at" TIMESTAMP(3),
ADD COLUMN "eta_updated_by_id" INTEGER;

ALTER TABLE "shipments" ADD CONSTRAINT "shipments_eta_updated_by_id_fkey" FOREIGN KEY ("eta_updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- the big lines' tracking pages (editable in the lookups)
UPDATE "carriers" c SET "tracking_url" = v.url
FROM (VALUES
  ('MAERSK', 'https://www.maersk.com/tracking/{no}'),
  ('MSC', 'https://www.msc.com/en/track-a-shipment?trackingNumber={no}'),
  ('CMA CGM', 'https://www.cma-cgm.com/ebusiness/tracking/search?SearchBy=Container&Reference={no}'),
  ('HAPAG-LLOYD', 'https://www.hapag-lloyd.com/en/online-business/track/track-by-container-solution.html?container={no}')
) AS v(name, url)
WHERE c."name" = v.name AND c."kind" = 'SEA' AND c."tracking_url" IS NULL;
