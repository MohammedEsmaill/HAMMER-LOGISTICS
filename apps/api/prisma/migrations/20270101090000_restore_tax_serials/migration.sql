-- A valid invoice's tax serial was replaced by the portal's uuid, though one had been
-- typed for it: each gets back the last serial typed for it, read from the audit log
-- (only when no other invoice has that serial since).
UPDATE "invoices" AS i
SET "tax_serial" = s.serial
FROM (
  SELECT DISTINCT ON ("entity_id") "entity_id", "after"->>'taxSerial' AS serial
  FROM "audit_logs"
  WHERE "entity" = 'invoice'
    AND "after" ? 'taxSerial'
    AND "after"->>'taxSerial' IS NOT NULL
  ORDER BY "entity_id", "created_at" DESC, "id" DESC
) AS s
WHERE i."id"::text = s."entity_id"
  AND i."eta_uuid" IS NOT NULL
  AND i."tax_serial" = i."eta_uuid"
  AND s.serial <> i."eta_uuid"
  AND NOT EXISTS (
    SELECT 1 FROM "invoices" o
    WHERE o."id" <> i."id" AND lower(o."tax_serial") = lower(s.serial)
  );
