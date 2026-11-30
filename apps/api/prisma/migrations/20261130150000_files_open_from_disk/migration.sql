-- files open from this computer's copy (Cloudinary keeps the other copy): the links of the
-- files already up point back at the copy on disk
UPDATE "shipment_documents" SET "url" = '/api/files/' || "local_key"
 WHERE "local_key" IS NOT NULL AND "url" NOT LIKE '/api/files/%';
UPDATE "party_documents" SET "url" = '/api/files/' || "local_key"
 WHERE "local_key" IS NOT NULL AND "url" NOT LIKE '/api/files/%';
UPDATE "finance_attachments" SET "url" = '/api/files/' || "local_key"
 WHERE "local_key" IS NOT NULL AND "url" NOT LIKE '/api/files/%';
