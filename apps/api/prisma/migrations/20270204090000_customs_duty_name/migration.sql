-- «رسوم مدفوعة النافذة الموحدة» is called «رسوم مدفوعة»: its statement lines follow
UPDATE "expense_types" SET "name" = 'رسوم مدفوعة'
 WHERE "scope" = 'SHIPMENT' AND "name" = 'رسوم مدفوعة النافذة الموحدة'
   AND NOT EXISTS (SELECT 1 FROM "expense_types" WHERE "scope" = 'SHIPMENT' AND "name" = 'رسوم مدفوعة');
