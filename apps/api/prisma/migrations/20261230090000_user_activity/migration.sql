-- CreateTable
CREATE TABLE "user_activity_spans" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "ended_at" TIMESTAMP(3) NOT NULL,
    "ip" TEXT,

    CONSTRAINT "user_activity_spans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_activity_spans_user_id_started_at_idx" ON "user_activity_spans"("user_id", "started_at");

-- CreateIndex
CREATE INDEX "user_activity_spans_started_at_idx" ON "user_activity_spans"("started_at");

-- AddForeignKey
ALTER TABLE "user_activity_spans" ADD CONSTRAINT "user_activity_spans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


