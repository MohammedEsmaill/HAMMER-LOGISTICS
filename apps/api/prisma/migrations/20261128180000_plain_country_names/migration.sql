-- Country names in plain English letters, without accents (TÜRKIYE → TURKIYE).
UPDATE "countries"
   SET "name_en" = translate("name_en", 'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏİÑÒÓÔÕÖØÙÚÛÜÝ’‘', 'AAAAAACEEEEIIIIINOOOOOOUUUUY''''')
 WHERE "name_en" <> translate("name_en", 'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏİÑÒÓÔÕÖØÙÚÛÜÝ’‘', 'AAAAAACEEEEIIIIINOOOOOOUUUUY''''');
