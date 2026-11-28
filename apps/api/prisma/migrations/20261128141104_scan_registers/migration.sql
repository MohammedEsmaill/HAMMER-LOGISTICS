-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "scan_registers" BOOLEAN NOT NULL DEFAULT false;

-- WAY OUT is the client SCAN registers for: marked if it is already there
UPDATE "clients" SET "scan_registers" = true WHERE upper(regexp_replace("name", '[^A-Za-z]', '', 'g')) = 'WAYOUT';
