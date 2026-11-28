-- The CLEARANCE quotation moves from the client to each factory: every factory starts
-- with its client's prices, and is changed on its own from then on.
ALTER TABLE "factories"
  ADD COLUMN "quote_final_base" DECIMAL(14,2),
  ADD COLUMN "quote_temporary_base" DECIMAL(14,2),
  ADD COLUMN "quote_import_extra_container" DECIMAL(14,2),
  ADD COLUMN "quote_export_base" DECIMAL(14,2),
  ADD COLUMN "quote_export_extra_container" DECIMAL(14,2);

UPDATE "factories" f
   SET "quote_final_base" = c."quote_final_base",
       "quote_temporary_base" = c."quote_temporary_base",
       "quote_import_extra_container" = c."quote_import_extra_container",
       "quote_export_base" = c."quote_export_base",
       "quote_export_extra_container" = c."quote_export_extra_container"
  FROM "clients" c
 WHERE c."id" = f."client_id";

ALTER TABLE "factories"
  ALTER COLUMN "quote_final_base" SET NOT NULL,
  ALTER COLUMN "quote_temporary_base" SET NOT NULL,
  ALTER COLUMN "quote_import_extra_container" SET NOT NULL,
  ALTER COLUMN "quote_export_base" SET NOT NULL,
  ALTER COLUMN "quote_export_extra_container" SET NOT NULL,
  ADD CONSTRAINT "factories_quote_not_negative" CHECK (
    "quote_final_base" >= 0 AND "quote_temporary_base" >= 0 AND "quote_import_extra_container" >= 0
    AND "quote_export_base" >= 0 AND "quote_export_extra_container" >= 0);

ALTER TABLE "clients"
  DROP COLUMN "quote_final_base",
  DROP COLUMN "quote_temporary_base",
  DROP COLUMN "quote_import_extra_container",
  DROP COLUMN "quote_export_base",
  DROP COLUMN "quote_export_extra_container";
