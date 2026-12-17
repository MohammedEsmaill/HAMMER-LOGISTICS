-- A client's or factory's paper is archived, not deleted: removed by mistake it is
-- restored; renewed, its former copy is kept in the archive.
ALTER TABLE "party_documents" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "party_documents" ADD COLUMN "deleted_by" INTEGER;
ALTER TABLE "party_documents" ADD COLUMN "archived_reason" TEXT;
CREATE INDEX "party_documents_deleted_at_idx" ON "party_documents"("deleted_at");
