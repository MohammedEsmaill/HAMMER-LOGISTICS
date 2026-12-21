-- a general expense item needs a receipt or not: without, the number is optional and
-- nothing waits for a receipt
ALTER TABLE "expense_types" ADD COLUMN "requires_receipt" BOOLEAN NOT NULL DEFAULT true;

UPDATE "expense_types" SET "requires_receipt" = false
WHERE "scope" = 'GENERAL' AND "name" IN ('إكراميات وتبرعات', 'انتقالات', 'نثريات', 'بوفيه');

-- the number is no longer a must for every receipt in hand: the item decides (in the service)
ALTER TABLE "general_expenses" DROP CONSTRAINT "general_expenses_receipt_when_held";
