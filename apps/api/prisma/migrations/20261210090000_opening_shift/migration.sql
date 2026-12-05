-- money_movements stays append-only. The one exception: the CEO changing an account's
-- opening balance after movements shifts every running balance (balance_after) by the
-- difference, inside a transaction that sets hammer.opening_shift; nothing else may change.
CREATE OR REPLACE FUNCTION "forbid_movement_change"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND current_setting('hammer.opening_shift', true) = 'on'
     AND (to_jsonb(NEW) - 'balance_after') = (to_jsonb(OLD) - 'balance_after') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'money_movements is append-only: correct with a reversal line';
END $$ LANGUAGE plpgsql;
