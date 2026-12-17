-- حالة خاصة: a client who pays its shipments' costs itself (H.E)
ALTER TABLE "clients" ADD COLUMN "special_case" BOOLEAN NOT NULL DEFAULT false;

-- WAY OUT becomes H.E, the first special-case client
UPDATE "clients"
   SET "name" = 'H.E', "special_case" = true, "updated_at" = now()
 WHERE upper(btrim("name")) IN ('WAY OUT', 'WAYOUT') AND "deleted_at" IS NULL;
