-- سماح الحراسة per yard: picking the yard in the Nafeza data fills the shipment's storage free days
ALTER TABLE "storage_yards" ADD COLUMN "storage_free_days" INTEGER;

-- the Alexandria yards' defaults
UPDATE "storage_yards" y
SET "storage_free_days" = v.days
FROM (VALUES ('حاويات الإسكندرية', 5), ('تحيا مصر', 6), ('صينية الإسكندرية', 7)) AS v(name, days),
     "ports" p
WHERE y."name" = v.name
  AND y."kind" = 'SEA'
  AND p."id" = y."port_id"
  AND p."code" = 'EGALY'
  AND y."storage_free_days" IS NULL;
