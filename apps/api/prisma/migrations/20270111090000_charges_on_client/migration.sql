-- A shipping-line transfer or a USD spend: its bank's charges on the client (with its
-- receipt, as before) or on the company (the general «المصاريف البنكية»).
ALTER TABLE "custodies" ADD COLUMN "charges_on_client" BOOLEAN NOT NULL DEFAULT true;

-- the ledger: on the client they stay with the receivable amount; on the company they
-- are a bank charge
DO $$
DECLARE
  def text := pg_get_viewdef('gl_lines_v'::regclass);
  was text := $q$('REIMBURSABLE'::text,(c.amount + c.bank_charges),(0)::numeric), (('MA:'::text || c.source_account_id),(0)::numeric,(c.amount + c.bank_charges))$q$;
  now text := $q$('REIMBURSABLE'::text,(c.amount + CASE WHEN c.charges_on_client THEN c.bank_charges ELSE (0)::numeric END),(0)::numeric), ('BANK_CHARGES'::text,CASE WHEN c.charges_on_client THEN (0)::numeric ELSE c.bank_charges END,(0)::numeric), (('MA:'::text || c.source_account_id),(0)::numeric,(c.amount + c.bank_charges))$q$;
BEGIN
  IF position(was IN def) = 0 THEN
    RAISE EXCEPTION 'gl_lines_v: the direct transfer lines were not found';
  END IF;
  EXECUTE 'CREATE OR REPLACE VIEW gl_lines_v AS ' || replace(def, was, now);
END $$;
