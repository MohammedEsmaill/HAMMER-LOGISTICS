-- An export's stages end at «تم الشحن»: one already past it comes back there, its move kept
-- in the stage history.
UPDATE "shipments"
   SET "stage_history" = COALESCE("stage_history", '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
         'from', "current_stage"::text,
         'to', 'SHIPPED',
         'movement', 'BACKWARD',
         'at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
         'recordedAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
         'by', (SELECT "id" FROM "users" ORDER BY "id" LIMIT 1),
         'reason', 'مراحل الصادر تنتهي عند «تم الشحن»')),
       "current_stage" = 'SHIPPED'
 WHERE "direction" = 'EXPORT'
   AND "current_stage" IN ('ARRIVED_DESTINATION', 'DELIVERED_TO_IMPORTER');
