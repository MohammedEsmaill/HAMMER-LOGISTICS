-- A sister company's own cash boxes (EGP, USD): its money, apart from ours. Money in or
-- out of a box alone is an entry (approved like ours); money between us and it is a
-- party movement with the box on the other side. Each box keeps its own ledger.



-- AlterTable
ALTER TABLE "party_movements" ADD COLUMN     "box_id" INTEGER;

-- CreateTable
CREATE TABLE "party_boxes" (
    "id" SERIAL NOT NULL,
    "party_id" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL,
    "opening_balance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "party_boxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "party_box_entries" (
    "id" SERIAL NOT NULL,
    "box_id" INTEGER NOT NULL,
    "direction" "MoneyDirection" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "entry_date" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "notes" TEXT,
    "approval_status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" INTEGER,
    "reviewed_at" TIMESTAMP(3),
    "manager_by" INTEGER,
    "manager_at" TIMESTAMP(3),
    "approved_by" INTEGER,
    "approved_at" TIMESTAMP(3),
    "rejected_by" INTEGER,
    "rejected_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "party_box_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "party_box_lines" (
    "id" BIGSERIAL NOT NULL,
    "box_id" INTEGER NOT NULL,
    "direction" "MoneyDirection" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "balance_after" DECIMAL(14,2) NOT NULL,
    "line_date" DATE NOT NULL,
    "entry_id" INTEGER,
    "party_movement_id" INTEGER,
    "reversal_of_id" BIGINT,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "party_box_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "party_boxes_party_id_currency_key" ON "party_boxes"("party_id", "currency");

-- CreateIndex
CREATE INDEX "party_box_entries_box_id_entry_date_idx" ON "party_box_entries"("box_id", "entry_date");

-- CreateIndex
CREATE INDEX "party_box_entries_approval_status_idx" ON "party_box_entries"("approval_status");

-- CreateIndex
CREATE UNIQUE INDEX "party_box_lines_reversal_of_id_key" ON "party_box_lines"("reversal_of_id");

-- CreateIndex
CREATE INDEX "party_box_lines_box_id_id_idx" ON "party_box_lines"("box_id", "id");

-- CreateIndex
CREATE INDEX "party_box_lines_entry_id_idx" ON "party_box_lines"("entry_id");

-- CreateIndex
CREATE INDEX "party_box_lines_party_movement_id_idx" ON "party_box_lines"("party_movement_id");

-- AddForeignKey
ALTER TABLE "party_boxes" ADD CONSTRAINT "party_boxes_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "internal_parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_entries" ADD CONSTRAINT "party_box_entries_box_id_fkey" FOREIGN KEY ("box_id") REFERENCES "party_boxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_entries" ADD CONSTRAINT "party_box_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_entries" ADD CONSTRAINT "party_box_entries_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_entries" ADD CONSTRAINT "party_box_entries_manager_by_fkey" FOREIGN KEY ("manager_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_entries" ADD CONSTRAINT "party_box_entries_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_entries" ADD CONSTRAINT "party_box_entries_rejected_by_fkey" FOREIGN KEY ("rejected_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_lines" ADD CONSTRAINT "party_box_lines_box_id_fkey" FOREIGN KEY ("box_id") REFERENCES "party_boxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_lines" ADD CONSTRAINT "party_box_lines_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "party_box_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_lines" ADD CONSTRAINT "party_box_lines_party_movement_id_fkey" FOREIGN KEY ("party_movement_id") REFERENCES "party_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_lines" ADD CONSTRAINT "party_box_lines_reversal_of_id_fkey" FOREIGN KEY ("reversal_of_id") REFERENCES "party_box_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_box_lines" ADD CONSTRAINT "party_box_lines_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_movements" ADD CONSTRAINT "party_movements_box_id_fkey" FOREIGN KEY ("box_id") REFERENCES "party_boxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "party_boxes"
  ADD CONSTRAINT "party_boxes_balance_not_negative" CHECK ("balance" >= 0);
ALTER TABLE "party_box_entries"
  ADD CONSTRAINT "party_box_entries_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "party_box_entries_rejection_reason" CHECK ("approval_status" <> 'REJECTED' OR "rejection_reason" IS NOT NULL);
ALTER TABLE "party_box_lines"
  ADD CONSTRAINT "party_box_lines_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "party_box_lines_one_source" CHECK (("entry_id" IS NULL) <> ("party_movement_id" IS NULL));
-- a box is the other side of money moved with us: funding or a payment only
ALTER TABLE "party_movements"
  ADD CONSTRAINT "party_movements_box" CHECK ("box_id" IS NULL OR "kind" IN ('FUNDING', 'PAYMENT'));

-- the entries go through the same approval cycle: listed with the other operations
DO $$
DECLARE
  def text := pg_get_viewdef('financial_operations_v'::regclass);
BEGIN
  EXECUTE 'CREATE OR REPLACE VIEW financial_operations_v AS ' || rtrim(def, '; ') || $q$
UNION ALL
 SELECT 'PARTY_BOX'::text AS type,
    e.id,
    (b.currency)::text AS currency,
    e.amount,
    e.entry_date AS operation_date,
    (e.approval_status)::text AS approval_status,
    e.created_by,
    e.created_at,
    e.version,
    e.rejection_reason,
    ip.name AS party,
    NULL::text AS file_no,
    GREATEST(e.created_at, e.reviewed_at, e.manager_at, e.approved_at, e.rejected_at) AS acted_at
   FROM ((party_box_entries e
     JOIN party_boxes b ON ((b.id = e.box_id)))
     JOIN internal_parties ip ON ((ip.id = b.party_id)))$q$;
END $$;
