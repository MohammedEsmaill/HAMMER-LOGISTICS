-- CreateEnum
CREATE TYPE "CancellationStatus" AS ENUM ('REQUESTED', 'CANCELLED', 'DECLINED');

-- CreateTable
CREATE TABLE "document_cancellations" (
    "id" SERIAL NOT NULL,
    "doc_type" TEXT NOT NULL,
    "doc_id" INTEGER NOT NULL,
    "status" "CancellationStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "previous_status" "ApprovalStatus",
    "requested_by" INTEGER NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_by" INTEGER,
    "decided_at" TIMESTAMP(3),
    "decline_reason" TEXT,
    "cancel_date" DATE,
    CONSTRAINT "document_cancellations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "document_cancellations_doc_type_doc_id_idx" ON "document_cancellations"("doc_type", "doc_id");
CREATE INDEX "document_cancellations_status_idx" ON "document_cancellations"("status");
ALTER TABLE "document_cancellations" ADD CONSTRAINT "document_cancellations_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "document_cancellations" ADD CONSTRAINT "document_cancellations_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- one live request or cancellation per document; a cancelled one has its day and decider
CREATE UNIQUE INDEX "document_cancellations_live" ON "document_cancellations"("doc_type", "doc_id")
  WHERE "status" IN ('REQUESTED', 'CANCELLED');
ALTER TABLE "document_cancellations"
  ADD CONSTRAINT "document_cancellations_reason" CHECK (length(btrim("reason")) >= 3),
  ADD CONSTRAINT "document_cancellations_doc_type" CHECK ("doc_type" IN
    ('EXPENSE', 'CARD', 'FEE_PAYMENT', 'TRANSPORT', 'SALARY', 'ADVANCE', 'TRANSFER', 'OTHER', 'PARTY', 'PARTY_BOX')),
  ADD CONSTRAINT "document_cancellations_decided" CHECK (
    "status" = 'REQUESTED' OR ("decided_by" IS NOT NULL AND "decided_at" IS NOT NULL)),
  ADD CONSTRAINT "document_cancellations_cancelled" CHECK (
    ("status" = 'CANCELLED') = ("cancel_date" IS NOT NULL));

-- a cancelled salary frees its month: one live salary per employee and month
DROP INDEX "salary_payments_employee_id_salary_month_key";
CREATE INDEX "salary_payments_employee_id_salary_month_idx" ON "salary_payments"("employee_id", "salary_month");
CREATE UNIQUE INDEX "salary_payments_live_month" ON "salary_payments"("employee_id", "salary_month")
  WHERE "approval_status" <> 'CANCELLED';

-- The general ledger: the documents as they were (gl_lines_base_v), and each cancelled one
-- taken back on its cancel day by the same lines, debit and credit swapped. A later change
-- to the documents' lines patches gl_lines_base_v.
ALTER VIEW "gl_lines_v" RENAME TO "gl_lines_base_v";

-- a cancelled visa receipt is no longer part of what a shipment's invoices clear
DO $$
DECLARE def text := pg_get_viewdef('gl_lines_base_v'::regclass);
BEGIN
  IF position('(v.voided_at IS NULL))) a,' IN def) = 0 THEN
    RAISE EXCEPTION 'gl_lines_base_v: the card subquery was not found';
  END IF;
  def := replace(def, '(v.voided_at IS NULL))) a,',
    '(v.voided_at IS NULL) AND (v.approval_status <> ''CANCELLED''::"ApprovalStatus"))) a,');
  EXECUTE 'CREATE OR REPLACE VIEW "gl_lines_base_v" AS ' || def;
END $$;

CREATE VIEW "gl_lines_v" AS
  SELECT * FROM "gl_lines_base_v"
  UNION ALL
  SELECT x."cancel_date", b."currency", b."source_type", b."source_id", b."ref",
         'إلغاء: ' || b."description", b."client_id", b."clearer_id", b."employee_id",
         b."party_id", b."shipment_id", b."account_key", b."credit", b."debit"
    FROM "gl_lines_base_v" b
    JOIN "document_cancellations" x
      ON x."status" = 'CANCELLED' AND x."doc_type" = b."source_type" AND x."doc_id" = b."source_id";

-- The journal likewise: the cancel day shows the money coming back (flow turned over).
ALTER VIEW "journal_v" RENAME TO "journal_base_v";
CREATE VIEW "journal_v" AS
  SELECT b.*, false AS "cancel_row" FROM "journal_base_v" b
  UNION ALL
  SELECT b."type", b."id", b."ref", x."cancel_date", b."currency", b."amount",
         CASE b."flow" WHEN 'IN' THEN 'OUT' WHEN 'OUT' THEN 'IN' ELSE b."flow" END,
         b."to_account_id", b."from_account_id", b."counterparty", b."file_no",
         'إلغاء: ' || b."description", b."approval_status", x."decided_by", x."decided_at",
         b."restricted", true
    FROM "journal_base_v" b
    JOIN "document_cancellations" x
      ON x."status" = 'CANCELLED' AND x."doc_type" = b."type" AND x."doc_id" = b."id";
