-- AlterEnum
ALTER TYPE "AccountType" ADD VALUE 'CLIENT';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "client_id" INTEGER,
ADD COLUMN     "display_name" TEXT,
ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A client's account: tied to its client only, with any email (the client's own);
-- the staff's accounts keep the company domain. (account_type compared as text: the
-- new value is not usable as an enum inside this migration's transaction.)
ALTER TABLE "users" DROP CONSTRAINT "users_account_owner";
ALTER TABLE "users" ADD CONSTRAINT "users_account_owner" CHECK (
  ("account_type"::text = 'EMPLOYEE' AND "employee_id" IS NOT NULL AND "clearer_id" IS NULL AND "client_id" IS NULL) OR
  ("account_type"::text = 'CLEARER'  AND "clearer_id"  IS NOT NULL AND "employee_id" IS NULL AND "client_id" IS NULL) OR
  ("account_type"::text = 'CLIENT'   AND "client_id"   IS NOT NULL AND "employee_id" IS NULL AND "clearer_id" IS NULL));
ALTER TABLE "users" DROP CONSTRAINT "users_email_domain";
ALTER TABLE "users" ADD CONSTRAINT "users_email_domain" CHECK (
  "account_type"::text = 'CLIENT' OR lower("email") ~ '^[a-z0-9._%+-]+@hammerline\.com$');
