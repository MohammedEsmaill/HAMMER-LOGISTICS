-- «املأ من البوليصة»: the carriers' bill templates taught from the settings screen
CREATE TABLE "bl_templates" (
    "carrier" TEXT NOT NULL,
    "detect" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "fields" JSONB NOT NULL DEFAULT '{}',
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bl_templates_pkey" PRIMARY KEY ("carrier")
);
