-- A bank's charges line points to the payment line it was charged on, so a statement
-- shows the payment and its charges on one line.
ALTER TABLE "money_movements" ADD COLUMN "charge_of_id" BIGINT;

CREATE UNIQUE INDEX "money_movements_charge_of_id_key" ON "money_movements"("charge_of_id");

ALTER TABLE "money_movements" ADD CONSTRAINT "money_movements_charge_of_id_fkey" FOREIGN KEY ("charge_of_id") REFERENCES "money_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- money_movements is append-only: the link is written once, for the lines posted before
ALTER TABLE "money_movements" DISABLE TRIGGER "money_movements_append_only";

-- The lines posted before: a charges line went out right after its payment, in the same
-- transaction (moments apart), on the same account and document, for the document's
-- charges. Lines whose document's charges changed since stay as they are.
WITH docs AS (
  SELECT 'TRANSFER' AS src, "id", "bank_charges" FROM "transfers" WHERE "bank_charges" > 0
  UNION ALL SELECT 'EXPENSE', "id", "bank_charges" FROM "general_expenses" WHERE "bank_charges" > 0
  UNION ALL SELECT 'CUSTODY', "id", "bank_charges" FROM "custodies" WHERE "bank_charges" > 0
  UNION ALL SELECT 'FEE_PAYMENT', "id", "bank_charges" FROM "clearer_fee_payments" WHERE "bank_charges" > 0
  UNION ALL SELECT 'PARTY', "id", "bank_charges" FROM "party_movements" WHERE "bank_charges" > 0
  UNION ALL SELECT 'ASSET', "id", "bank_charges" FROM "asset_transactions" WHERE "bank_charges" > 0
  UNION ALL SELECT 'TRANSPORT_PAYMENT', "id", "bank_charges" FROM "transport_payments" WHERE "bank_charges" > 0
),
mv AS (
  SELECT m."id", m."account_id", m."source", m."created_at", m."direction", m."amount",
         coalesce(m."transfer_id", m."expense_id", m."custody_id", m."fee_payment_id",
                  m."party_movement_id", m."asset_transaction_id", m."transport_payment_id") AS doc
    FROM "money_movements" m
   WHERE m."reversal_of_id" IS NULL
),
pairs AS (
  SELECT c."id" AS charge_id,
         (SELECT max(p."id") FROM mv p
           WHERE p."account_id" = c."account_id" AND p."source" = c."source" AND p.doc = c.doc
             AND p."id" < c."id" AND c."created_at" - p."created_at" < interval '5 seconds') AS main_id
    FROM mv c
    JOIN docs d ON d.src = c."source"::text AND d."id" = c.doc
   WHERE c."direction" = 'OUT' AND c."amount" = d."bank_charges"
)
UPDATE "money_movements" m SET "charge_of_id" = pairs.main_id
  FROM pairs
 WHERE m."id" = pairs.charge_id AND pairs.main_id IS NOT NULL;

-- their reversals: the charges' reversal points to the payment's reversal
UPDATE "money_movements" r SET "charge_of_id" = rm."id"
  FROM "money_movements" c, "money_movements" rm
 WHERE r."reversal_of_id" = c."id" AND c."charge_of_id" IS NOT NULL
   AND rm."reversal_of_id" = c."charge_of_id";

ALTER TABLE "money_movements" ENABLE TRIGGER "money_movements_append_only";
