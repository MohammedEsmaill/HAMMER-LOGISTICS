-- each user's own screens: columns, remembered filters, favorites, start page, density
ALTER TABLE "users" ADD COLUMN "ui_prefs" JSONB NOT NULL DEFAULT '{}';
