-- Dec 2026: the actual arrival date, and the port's free days (storage and demurrage)
ALTER TABLE "shipments" ADD COLUMN "arrival_date" DATE,
  ADD COLUMN "storage_free_days" INTEGER,
  ADD COLUMN "demurrage_free_days" INTEGER;
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_free_days_check"
  CHECK (("storage_free_days" IS NULL OR "storage_free_days" BETWEEN 0 AND 365)
     AND ("demurrage_free_days" IS NULL OR "demurrage_free_days" BETWEEN 0 AND 365));

ALTER TYPE "InboxKind" ADD VALUE 'FREE_DAYS_ENDING';
ALTER TYPE "NotificationKind" ADD VALUE 'FREE_DAYS_ENDING';
