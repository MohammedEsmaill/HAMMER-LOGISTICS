-- an export may be registered without its packages count (completed before its delivery)
ALTER TABLE "shipments" ALTER COLUMN "packages_count" DROP NOT NULL;
