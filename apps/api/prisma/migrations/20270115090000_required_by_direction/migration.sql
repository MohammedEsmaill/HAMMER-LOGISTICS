-- A shipment paper is required on imports, on exports, or on both, each on its own.
ALTER TABLE "shipment_document_types"
  ADD COLUMN "required_import" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "required_export" BOOLEAN NOT NULL DEFAULT false;

-- a required paper stays required on the directions it is for
UPDATE "shipment_document_types"
   SET "required_import" = "required" AND ("direction" IS NULL OR "direction" = 'IMPORT'),
       "required_export" = "required" AND ("direction" IS NULL OR "direction" = 'EXPORT');

ALTER TABLE "shipment_document_types" DROP COLUMN "required";
