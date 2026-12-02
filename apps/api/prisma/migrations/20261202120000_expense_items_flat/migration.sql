-- Dec 2026: the general expense items stand on their own, no main items any more. Every
-- item goes to the general expenses account, except one already used in a closed month
-- (its figures there stay as they were closed). The seven former main items become items.
UPDATE "expense_types" t
   SET "category" = 'GENERAL_EXPENSES'
 WHERE t."scope" = 'GENERAL'
   AND t."category" IS DISTINCT FROM 'GENERAL_EXPENSES'
   AND NOT EXISTS (
     SELECT 1 FROM "general_expenses" x
       JOIN "fiscal_months" f ON f."month" = date_trunc('month', x."expense_date")::date AND f."status" = 'CLOSED'
      WHERE x."expense_type_id" = t."id");

INSERT INTO "expense_types" ("name", "scope", "category")
SELECT n, 'GENERAL', 'GENERAL_EXPENSES'
  FROM (VALUES ('مصاريف عمومية'), ('انتقالات'), ('إكراميات وتبرعات'), ('نثريات'), ('مشتريات'), ('عمولات'), ('فواتير ومرافق')) v(n)
 WHERE NOT EXISTS (SELECT 1 FROM "expense_types" t WHERE t."scope" = 'GENERAL' AND t."name" = v.n);

DELETE FROM "settings" WHERE "key" = 'expenses.hiddenCategories';
