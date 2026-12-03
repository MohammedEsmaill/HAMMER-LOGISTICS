-- Dec 2026: the team's notes on a shipment
ALTER TABLE "shipments" ADD COLUMN "notes" TEXT;
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_notes_length" CHECK (char_length("notes") <= 2000);
