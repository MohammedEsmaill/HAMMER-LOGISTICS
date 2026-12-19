-- «مستندات تشغيل الشهادة» replace «الكشف والعينة» and «مستندات النافذة»: each shipment picks its
-- papers from one list and marks each received and uploaded. «شهادة المنشأ» leaves the
-- Nafeza attachments.

INSERT INTO "nafeza_list_items" ("list", "name", "is_default", "sort_order") VALUES
('CERT_DOC', 'محضر حجز عينة', false, 1),
('CERT_DOC', 'كشف سماح استخلاص مؤقت', false, 2),
('CERT_DOC', 'علم وزن', false, 3),
('CERT_DOC', 'ملحق 4', false, 4),
('CERT_DOC', 'تعهد إسرائيل', false, 5),
('CERT_DOC', 'تعهد مكن', false, 6),
('CERT_DOC', 'فاتورة مختومة من الهيئة العامة للاستثمار', false, 7),
('CERT_DOC', 'كتالوج الأصناف', false, 8);

-- the old checks: carried over where they have a match (done = received and uploaded,
-- still asked = neither, not needed = dropped)
WITH map(old_name, new_name) AS (VALUES
  ('حجز عينة', 'محضر حجز عينة'),
  ('كشف استخلاص', 'كشف سماح استخلاص مؤقت'),
  ('علم وزن', 'علم وزن'),
  ('كتالوج', 'كتالوج الأصناف'),
  ('فاتورة استثمار', 'فاتورة مختومة من الهيئة العامة للاستثمار')
),
pairs AS (
  SELECT o.id AS old_id, n.id AS new_id
  FROM map
  JOIN "nafeza_list_items" o ON o.name = map.old_name AND o.list IN ('EXAM_CHECK', 'DOC_CHECK')
  JOIN "nafeza_list_items" n ON n.name = map.new_name AND n.list = 'CERT_DOC'
),
docs AS (
  SELECT s.id,
    COALESCE(jsonb_agg(
      jsonb_build_object(
        'itemId', p.new_id,
        'received', CASE WHEN c ->> 'state' = 'DONE'
          THEN jsonb_build_object('at', c -> 'at', 'by', c -> 'by', 'byName', c -> 'byName') END,
        'uploaded', CASE WHEN c ->> 'state' = 'DONE'
          THEN jsonb_build_object('at', c -> 'at', 'by', c -> 'by', 'byName', c -> 'byName') END
      ) ORDER BY ord
    ) FILTER (WHERE p.new_id IS NOT NULL AND c ->> 'state' <> 'NA'), '[]'::jsonb) AS docs
  FROM "shipments" s
  CROSS JOIN LATERAL jsonb_array_elements(s.nafeza -> 'checks') WITH ORDINALITY AS e(c, ord)
  LEFT JOIN pairs p ON p.old_id = (c ->> 'itemId')::int
  WHERE jsonb_typeof(s.nafeza -> 'checks') = 'array'
  GROUP BY s.id
)
UPDATE "shipments" s
SET nafeza = (s.nafeza - 'checks') || jsonb_build_object('docs', docs.docs)
FROM docs WHERE docs.id = s.id;

-- an empty checks list leaves nothing to carry
UPDATE "shipments"
SET nafeza = (nafeza - 'checks') || '{"docs": []}'::jsonb
WHERE nafeza ? 'checks';

UPDATE "nafeza_list_items" SET "is_active" = false, "is_default" = false
WHERE "list" IN ('EXAM_CHECK', 'DOC_CHECK');

-- «شهادة المنشأ»: off the list, and off every shipment not approved yet
UPDATE "shipments" s
SET nafeza = jsonb_set(s.nafeza, '{attachments}', COALESCE((
  SELECT jsonb_agg(a ORDER BY ord)
  FROM jsonb_array_elements(s.nafeza -> 'attachments') WITH ORDINALITY AS e(a, ord)
  WHERE (a ->> 'itemId')::int NOT IN (
    SELECT id FROM "nafeza_list_items" WHERE "list" = 'ATTACHMENT' AND "name" = 'شهادة المنشأ')
), '[]'::jsonb))
WHERE jsonb_typeof(s.nafeza -> 'attachments') = 'array'
  AND s.current_stage NOT IN ('APPROVED', 'DUTIES_PAID', 'RELEASE_DELIVERED', 'CLEARED');

UPDATE "nafeza_list_items" SET "is_active" = false, "is_default" = false
WHERE "list" = 'ATTACHMENT' AND "name" = 'شهادة المنشأ';
