-- a client brought from the old system may have no mobile yet (empty until it is filled in)
ALTER TABLE "clients" DROP CONSTRAINT "clients_mobile_format";
ALTER TABLE "clients" ADD CONSTRAINT "clients_mobile_format" CHECK ("mobile" = '' OR "mobile" ~ '^01[0125][0-9]{8}$');
