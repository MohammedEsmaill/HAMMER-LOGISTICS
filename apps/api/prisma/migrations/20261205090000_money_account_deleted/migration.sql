-- A bank account or visa card deleted after it had movements: hidden, its history kept.
ALTER TABLE "money_accounts" ADD COLUMN "deleted_at" TIMESTAMP(3);
