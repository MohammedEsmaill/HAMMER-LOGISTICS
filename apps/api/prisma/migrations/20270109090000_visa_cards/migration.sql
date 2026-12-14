-- Visa cards: in a clearer's or an employee's name, an alert line for their balance;
-- a clearer's debit visa told apart from his bank accounts.

-- AlterEnum
ALTER TYPE "InboxKind" ADD VALUE 'CARD_LOW_BALANCE';

-- AlterTable
ALTER TABLE "beneficiaries" ADD COLUMN     "debit_card" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "money_accounts" ADD COLUMN     "holder_employee_id" INTEGER,
ADD COLUMN     "low_balance_alert" DECIMAL(14,2) NOT NULL DEFAULT 100000,
ADD COLUMN     "low_balance_alerted" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "money_accounts" ADD CONSTRAINT "money_accounts_holder_employee_id_fkey" FOREIGN KEY ("holder_employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- one holder at most: a clearer or an employee, on a card only
ALTER TABLE "money_accounts" ADD CONSTRAINT "money_accounts_one_holder"
  CHECK ("holder_clearer_id" IS NULL OR "holder_employee_id" IS NULL);
ALTER TABLE "money_accounts" ADD CONSTRAINT "money_accounts_holder_card"
  CHECK ("holder_employee_id" IS NULL OR "type" = 'CARD');
ALTER TABLE "money_accounts" ADD CONSTRAINT "money_accounts_low_balance_alert"
  CHECK ("low_balance_alert" >= 0);
