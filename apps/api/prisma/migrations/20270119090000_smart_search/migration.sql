-- The smart search: names and numbers compared in one normal form, matched through
-- trigram indexes (a part of the text, or a near spelling).
--
-- hl_norm: Arabic text as people type it either way: أ إ آ ٱ → ا, ى ی → ي, ة → ه, ک → ك,
-- the diacritics and the tatweel dropped, Arabic digits as 0-9, lower case.
CREATE OR REPLACE FUNCTION hl_norm(t text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$
    SELECT lower(regexp_replace(
      translate(coalesce(t, ''), 'أإآٱىیةک٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', 'ااااييهك01234567890123456789'),
      '[ًٌٍَُِّْٰـ]', '', 'g'))
  $$;

-- hl_code: a number or a code with only its letters and digits, upper case:
-- «hl26 0001» = «HL26-0001», «MEDU 123456-7» = «MEDU1234567», «R٩٠٠١» = «R9001».
CREATE OR REPLACE FUNCTION hl_code(t text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$
    SELECT upper(regexp_replace(
      translate(coalesce(t, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
      '[^A-Za-z0-9]', '', 'g'))
  $$;

-- pg_trgm is a trusted extension (PostgreSQL 13+): the database's owner adds it. Without
-- it the search still works (no near spellings, no indexes).
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN insufficient_privilege OR undefined_file THEN
  RAISE NOTICE 'pg_trgm not available: the search works without near spellings';
END $$;

DO $$
DECLARE
  ix record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    RETURN;
  END IF;
  FOR ix IN
    SELECT * FROM (VALUES
      ('shipments_file_no_trgm', 'shipments', 'hl_code("file_no")'),
      ('shipments_reference_trgm', 'shipments', 'hl_code("reference_number")'),
      ('shipments_certificate_trgm', 'shipments', 'hl_code("certificate_no")'),
      ('shipments_hbl_trgm', 'shipments', 'hl_code("hbl_number")'),
      ('shipments_mbl_trgm', 'shipments', 'hl_code("mbl_number")'),
      ('shipments_booking_trgm', 'shipments', 'hl_code("booking_no")'),
      ('shipments_commodity_trgm', 'shipments', 'hl_norm("commodity")'),
      ('shipments_vessel_trgm', 'shipments', 'hl_norm("vessel_name")'),
      ('bill_numbers_number_trgm', 'bill_numbers', 'hl_code("number")'),
      ('shipment_containers_no_trgm', 'shipment_containers', 'hl_code("container_no")'),
      ('clients_name_trgm', 'clients', 'hl_norm("name")'),
      ('clearers_name_trgm', 'clearers', 'hl_norm("full_name")'),
      ('employees_name_trgm', 'employees', 'hl_norm("full_name")'),
      ('transport_suppliers_name_trgm', 'transport_suppliers', 'hl_norm("name")'),
      ('invoices_no_trgm', 'invoices', 'hl_code("invoice_no")'),
      ('invoices_serial_trgm', 'invoices', 'hl_code("tax_serial")'),
      ('custodies_no_trgm', 'custodies', 'hl_code("custody_no")'),
      ('custody_items_receipt_trgm', 'custody_items', 'hl_code("receipt_no")'),
      ('card_payments_reference_trgm', 'card_payments', 'hl_code("reference")'),
      ('permit_copies_reference_trgm', 'permit_copies', 'hl_code("reference")'),
      ('transport_claim_items_receipt_trgm', 'transport_claim_items', 'hl_code("receipt_no")'),
      ('general_expenses_payee_trgm', 'general_expenses', 'hl_norm("payee")'),
      ('general_expenses_receipt_trgm', 'general_expenses', 'hl_code("receipt_no")')
    ) AS v(name, tbl, expr)
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I USING gin ((%s) gin_trgm_ops)', ix.name, ix.tbl, ix.expr);
  END LOOP;
END $$;
