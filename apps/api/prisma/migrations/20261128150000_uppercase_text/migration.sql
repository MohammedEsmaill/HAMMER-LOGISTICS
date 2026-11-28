-- English letters are kept in CAPITAL everywhere (search finds a word however it was
-- typed), except: emails (small), passwords and sessions, the encrypted national IDs
-- and phones with their hashes, file names, links and storage ids, system keys, and
-- the append-only logs. Arabic is not touched by upper().
UPDATE "users" SET "email" = lower("email") WHERE "email" <> lower("email");
UPDATE "clients" SET "email" = lower("email") WHERE "email" <> lower("email");

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.table_name, c.column_name
      FROM information_schema.columns c
      JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
     WHERE c.table_schema = 'public'
       AND t.table_type = 'BASE TABLE'
       AND c.data_type IN ('text', 'character varying')
       AND c.table_name NOT IN ('_prisma_migrations', 'audit_logs', 'attendance_logs', 'notifications',
                                'inbox_items', 'sequences', 'settings', 'bank_reconciliation_items')
       AND c.table_name || '.' || c.column_name NOT IN (
         'users.email', 'users.password_hash', 'users.session_id', 'users.signature_name',
         'clients.email',
         'employees.national_id', 'employees.national_id_hash', 'employees.phone', 'employees.phone_hash',
         'clearers.national_id', 'clearers.national_id_hash', 'clearers.phone', 'clearers.phone_hash',
         'shipment_documents.file_name', 'shipment_documents.local_key', 'shipment_documents.mime_type',
         'shipment_documents.public_id', 'shipment_documents.url',
         'party_documents.file_name', 'party_documents.local_key', 'party_documents.mime_type',
         'party_documents.public_id', 'party_documents.url')
  LOOP
    BEGIN
      EXECUTE format('UPDATE %I SET %I = upper(%I) WHERE %I <> upper(%I)',
                     r.table_name, r.column_name, r.column_name, r.column_name, r.column_name);
    EXCEPTION WHEN unique_violation THEN
      -- two values that differ only by letter case: that column is left as it was
      RAISE NOTICE 'Left %.% as it was: two of its values differ only by letter case', r.table_name, r.column_name;
    END;
  END LOOP;
END $$;
