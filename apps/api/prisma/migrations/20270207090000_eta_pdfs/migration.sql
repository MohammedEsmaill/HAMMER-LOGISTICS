-- The tax portal's own PDF of a valid invoice or note, kept once fetched
-- CreateTable
CREATE TABLE "eta_pdfs" (
    "id" SERIAL NOT NULL,
    "eta_uuid" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eta_pdfs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "eta_pdfs_eta_uuid_key" ON "eta_pdfs"("eta_uuid");
