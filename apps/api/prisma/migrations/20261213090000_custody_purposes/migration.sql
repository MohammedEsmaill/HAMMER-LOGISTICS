-- The custody purposes the office uses: تعديل إذن، حراسة، غرامة (with تفريغ and صرف)
ALTER TYPE "CustodyPurpose" ADD VALUE 'DO_AMENDMENT';
ALTER TYPE "CustodyPurpose" ADD VALUE 'GUARD';
ALTER TYPE "CustodyPurpose" ADD VALUE 'FINE';

-- A shipping agency may be kept by its name alone


-- AlterTable
ALTER TABLE "beneficiaries" ALTER COLUMN "bank_name" DROP NOT NULL,
ALTER COLUMN "account_number" DROP NOT NULL;


-- The holder rule takes the new purposes (compared as text: a value added above cannot be
-- used as the enum in the same transaction); the old storage purpose stays for old rows
ALTER TABLE "custodies" DROP CONSTRAINT "custodies_holder";
ALTER TABLE "custodies" ADD CONSTRAINT "custodies_holder" CHECK (
     ("holder_type" = 'AGENT' AND "agent_employee_id" IS NOT NULL AND "clearer_id" IS NULL
      AND "purpose"::text IN ('UNLOADING', 'RELEASE', 'STORAGE', 'DO_AMENDMENT', 'GUARD', 'FINE') AND "currency" = 'EGP')
  OR ("holder_type" = 'WAY_OUT' AND "agent_employee_id" IS NULL AND "clearer_id" IS NULL
      AND "purpose"::text IN ('UNLOADING', 'RELEASE', 'STORAGE', 'DO_AMENDMENT', 'GUARD', 'FINE') AND "currency" = 'USD')
  OR ("holder_type" = 'CLEARER' AND "clearer_id" IS NOT NULL AND "agent_employee_id" IS NULL
      AND "purpose" IS NULL AND "currency" = 'EGP')
  OR ("holder_type" = 'BANK_TRANSFER' AND "agent_employee_id" IS NULL AND "clearer_id" IS NULL
      AND ("purpose" IS NULL OR "purpose"::text IN ('UNLOADING', 'RELEASE', 'STORAGE', 'DO_AMENDMENT', 'GUARD', 'FINE')))
);
