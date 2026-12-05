-- the e-invoice serial the client accountant gives a VAT invoice (once in the system)
ALTER TABLE "invoices" ADD COLUMN "tax_serial" TEXT;
CREATE UNIQUE INDEX "invoices_tax_serial_key" ON "invoices"("tax_serial");
