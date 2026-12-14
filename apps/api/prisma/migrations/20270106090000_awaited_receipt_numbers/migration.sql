-- An operation paid before its original receipt came may be recorded without the
-- receipt's number: it is written when the original is received.

-- general expenses: the number may wait, never once the receipt is in hand
ALTER TABLE "general_expenses" ALTER COLUMN "receipt_no" DROP NOT NULL;
ALTER TABLE "general_expenses" ADD CONSTRAINT "general_expenses_receipt_when_held"
  CHECK ("receipt_no" IS NOT NULL OR NOT "receipt_held");

-- custody lines (a transfer to a shipping line, a USD spend): an awaited receipt stands for the line
ALTER TABLE "custody_items" DROP CONSTRAINT "custody_items_receipt_or_description";
ALTER TABLE "custody_items" ADD CONSTRAINT "custody_items_receipt_or_description"
  CHECK ("settlement_id" IS NOT NULL OR "receipt_no" IS NOT NULL OR "description" IS NOT NULL OR NOT "receipt_held");
