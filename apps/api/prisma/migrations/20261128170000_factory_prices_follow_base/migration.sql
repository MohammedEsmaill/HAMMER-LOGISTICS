-- A factory keeps only the prices set for it; an item it has none for takes the base
-- price, and a change to the base reaches it. The copies made when a factory or an item
-- was added, still at the base price, are removed: those factories follow the base.
DELETE FROM "factory_item_prices" fp
 USING "settlement_items" i
 WHERE i."id" = fp."settlement_item_id" AND fp."price" = i."price";
