-- «معاملة دولاري (الخزنة)»: the USD cash box fed by a cheque whose number may be left out
-- (the app still asks a cheque's number everywhere else)
ALTER TABLE "transfers" DROP CONSTRAINT "transfers_payment_reference";
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_payment_reference"
  CHECK ("payment_method" IS NULL OR "payment_method" = 'CHEQUE' OR "cheque_no" IS NOT NULL);

-- its spend on a shipment is closed when recorded (like a transfer to a shipping line):
-- named as it is in the journal and the general ledger
DO $$
BEGIN
  EXECUTE 'CREATE OR REPLACE VIEW "journal_v" AS '
    || replace(pg_get_viewdef('"journal_v"'::regclass), 'إيداع دولاري', 'معاملة دولاري');
  EXECUTE 'CREATE OR REPLACE VIEW "gl_lines_v" AS '
    || replace(
         replace(
           pg_get_viewdef('"gl_lines_v"'::regclass),
           $r$'تحويل لخط ملاحي'::text AS text$r$,
           $r$CASE WHEN c.holder_type = 'WAY_OUT'::"CustodyHolder" THEN 'معاملة دولاري'::text ELSE 'تحويل لخط ملاحي'::text END AS text$r$),
         $r$'إلغاء تحويل لخط ملاحي'::text AS text$r$,
         $r$CASE WHEN c.holder_type = 'WAY_OUT'::"CustodyHolder" THEN 'إلغاء معاملة دولاري'::text ELSE 'إلغاء تحويل لخط ملاحي'::text END AS text$r$);
END $$;
