-- AlterEnum
ALTER TYPE "BeneficiaryKind" ADD VALUE 'EMPLOYEE';

-- AlterTable
ALTER TABLE "beneficiaries" ADD COLUMN     "employee_id" INTEGER;

-- AlterTable
ALTER TABLE "employee_advances" ADD COLUMN     "beneficiary_id" INTEGER;

-- AlterTable
ALTER TABLE "salary_payments" ADD COLUMN     "beneficiary_id" INTEGER;

-- AddForeignKey
ALTER TABLE "salary_payments" ADD CONSTRAINT "salary_payments_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "beneficiaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_advances" ADD CONSTRAINT "employee_advances_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "beneficiaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "beneficiaries" ADD CONSTRAINT "beneficiaries_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- an employee's account belongs to exactly one employee
ALTER TABLE "beneficiaries"
  ADD CONSTRAINT "beneficiaries_employee" CHECK (("kind"::text = 'EMPLOYEE') = ("employee_id" IS NOT NULL));

CREATE INDEX "beneficiaries_employee_id_idx" ON "beneficiaries"("employee_id");
