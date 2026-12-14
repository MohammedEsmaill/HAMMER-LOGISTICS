-- «أغراض التحويل»: the purposes a transfer to a shipping line, a USD spend or an agent's
-- custody is recorded for become a list kept in «القوائم الثابتة» (they were fixed).

CREATE TABLE "transfer_purposes" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "for_shipping_line" BOOLEAN NOT NULL DEFAULT true,
    "for_usd" BOOLEAN NOT NULL DEFAULT true,
    "for_agent" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "transfer_purposes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transfer_purposes_name" CHECK (length(btrim("name")) >= 2)
);
CREATE UNIQUE INDEX "transfer_purposes_name_key" ON "transfer_purposes"("name");

-- the purposes there were, in the office's order; أرضيات and تخليص were no longer offered
INSERT INTO "transfer_purposes" ("id", "name", "is_active", "sort_order") VALUES
  (1, 'تفريغ', true, 1),
  (2, 'تعديل إذن', true, 2),
  (3, 'حراسة', true, 3),
  (4, 'غرامة', true, 4),
  (5, 'صرف', true, 5),
  (6, 'أرضيات', false, 6),
  (7, 'تخليص', false, 7);
SELECT setval(pg_get_serial_sequence('transfer_purposes', 'id'), 7);

-- each custody keeps its purpose
ALTER TABLE "custodies" ADD COLUMN "purpose_id" INTEGER;
UPDATE "custodies" SET "purpose_id" = CASE "purpose"::text
    WHEN 'UNLOADING' THEN 1 WHEN 'DO_AMENDMENT' THEN 2 WHEN 'GUARD' THEN 3
    WHEN 'FINE' THEN 4 WHEN 'RELEASE' THEN 5 WHEN 'STORAGE' THEN 6 WHEN 'CLEARANCE' THEN 7
  END
 WHERE "purpose" IS NOT NULL;
ALTER TABLE "custodies" ADD CONSTRAINT "custodies_purpose_id_fkey" FOREIGN KEY ("purpose_id")
  REFERENCES "transfer_purposes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "custodies_purpose_id_idx" ON "custodies"("purpose_id");

-- the journal names the purpose from the list
DO $$
DECLARE
  def text := pg_get_viewdef('journal_v'::regclass);
  fixed text;
BEGIN
  fixed := regexp_replace(def, 'CASE c\.purpose\s.*?\sEND', '( SELECT tp.name FROM transfer_purposes tp WHERE tp.id = c.purpose_id)');
  IF fixed = def OR fixed ~ 'c\.purpose\M' THEN
    RAISE EXCEPTION 'journal_v: the purpose label was not found';
  END IF;
  EXECUTE 'CREATE OR REPLACE VIEW journal_v AS ' || fixed;
END $$;

ALTER TABLE "custodies" DROP COLUMN "purpose";
DROP TYPE "CustodyPurpose";
ALTER TABLE "transfer_purposes" ALTER COLUMN "updated_at" DROP DEFAULT;
