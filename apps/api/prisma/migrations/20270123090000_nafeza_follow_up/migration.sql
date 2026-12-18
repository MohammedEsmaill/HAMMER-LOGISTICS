-- Nafeza follow-up for sea imports: its fixed lists, the shipment's Nafeza fields and
-- work state, holds, the daily follow-up and the ACID numbers booked ahead.
-- CreateEnum
CREATE TYPE "NafezaList" AS ENUM ('CONTRACT_TERM', 'AGREEMENT', 'HOLD_TYPE', 'ATTACHMENT', 'EXAM_CHECK', 'DOC_CHECK');

-- AlterEnum
ALTER TYPE "InboxKind" ADD VALUE 'NAFEZA';

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "accepted_value" DECIMAL(14,2),
ADD COLUMN     "agreement_applies" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "agreement_id" INTEGER,
ADD COLUMN     "contract_term_id" INTEGER,
ADD COLUMN     "declared_value" DECIMAL(14,2),
ADD COLUMN     "nafeza" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "origin_certificate" TEXT;

-- CreateTable
CREATE TABLE "nafeza_list_items" (
    "id" SERIAL NOT NULL,
    "list" "NafezaList" NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nafeza_list_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_holds" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "type_id" INTEGER NOT NULL,
    "note" TEXT,
    "expected_on" DATE,
    "opened_by" INTEGER NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_by" INTEGER,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "shipment_holds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_follow_ups" (
    "id" SERIAL NOT NULL,
    "shipment_id" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "acid_reservations" (
    "id" SERIAL NOT NULL,
    "acid_no" TEXT NOT NULL,
    "client_id" INTEGER NOT NULL,
    "factory_id" INTEGER NOT NULL,
    "shipper" TEXT NOT NULL,
    "discharge_port_id" INTEGER,
    "issued_on" DATE NOT NULL,
    "regime" "CustomsRegime" NOT NULL,
    "notes" TEXT,
    "extended_on" DATE,
    "extended_by" INTEGER,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "acid_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "nafeza_list_items_list_name_key" ON "nafeza_list_items"("list", "name");

-- CreateIndex
CREATE INDEX "shipment_holds_shipment_id_idx" ON "shipment_holds"("shipment_id");

-- CreateIndex
CREATE INDEX "shipment_holds_resolved_at_idx" ON "shipment_holds"("resolved_at");

-- CreateIndex
CREATE INDEX "shipment_follow_ups_shipment_id_created_at_idx" ON "shipment_follow_ups"("shipment_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "acid_reservations_acid_no_key" ON "acid_reservations"("acid_no");

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_contract_term_id_fkey" FOREIGN KEY ("contract_term_id") REFERENCES "nafeza_list_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_agreement_id_fkey" FOREIGN KEY ("agreement_id") REFERENCES "nafeza_list_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_holds" ADD CONSTRAINT "shipment_holds_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_holds" ADD CONSTRAINT "shipment_holds_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "nafeza_list_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_holds" ADD CONSTRAINT "shipment_holds_opened_by_fkey" FOREIGN KEY ("opened_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_holds" ADD CONSTRAINT "shipment_holds_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_follow_ups" ADD CONSTRAINT "shipment_follow_ups_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_follow_ups" ADD CONSTRAINT "shipment_follow_ups_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acid_reservations" ADD CONSTRAINT "acid_reservations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acid_reservations" ADD CONSTRAINT "acid_reservations_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acid_reservations" ADD CONSTRAINT "acid_reservations_discharge_port_id_fkey" FOREIGN KEY ("discharge_port_id") REFERENCES "ports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acid_reservations" ADD CONSTRAINT "acid_reservations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acid_reservations" ADD CONSTRAINT "acid_reservations_extended_by_fkey" FOREIGN KEY ("extended_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- the lists' first items (the Nafeza team adds more from «القوائم الثابتة»)
INSERT INTO "nafeza_list_items" ("list", "name", "is_default", "sort_order") VALUES
('CONTRACT_TERM', 'CIF', false, 1),
('CONTRACT_TERM', 'CFR', false, 2),
('CONTRACT_TERM', 'FOB', true, 3),
('CONTRACT_TERM', 'EX-W', true, 4),
('AGREEMENT', 'النظام الأساسي', false, 1),
('AGREEMENT', 'اتفاقية الشراكة المصرية الأوروبية', false, 2),
('AGREEMENT', 'تونس', false, 3),
('AGREEMENT', 'ليبيا', false, 4),
('AGREEMENT', 'سوريا', false, 5),
('AGREEMENT', 'المغرب', false, 6),
('AGREEMENT', 'تجارة طائرات مدنية', false, 7),
('AGREEMENT', 'السوق المشتركة للشرق والجنوب الأفريقي', false, 8),
('AGREEMENT', 'العراق', false, 9),
('AGREEMENT', 'فلسطين', false, 10),
('AGREEMENT', 'تيسير التبادل التجاري بين الدول العربية', false, 11),
('AGREEMENT', 'بروتوكول المناطق الصناعية المؤهلة', false, 12),
('AGREEMENT', 'اتفاقية تركيا', false, 13),
('AGREEMENT', 'اتفاقية أغادير', false, 14),
('AGREEMENT', 'الأفتا', false, 15),
('AGREEMENT', 'اتفاقية أمريكا اللاتينية الميركوسور', false, 16),
('AGREEMENT', 'السودان', false, 17),
('AGREEMENT', 'لبنان', false, 18),
('AGREEMENT', 'نظام الجات', false, 19),
('AGREEMENT', 'الأردن', false, 20),
('AGREEMENT', 'GSTP', false, 21),
('AGREEMENT', 'اتفاقية بريطانيا', false, 22),
('AGREEMENT', 'حرة أفريقيا أ', false, 23),
('AGREEMENT', 'حرة أفريقيا ب', false, 24),
('AGREEMENT', 'اتفاقية صربيا', false, 25),
('HOLD_TYPE', 'انتظار المتعامل', false, 1),
('HOLD_TYPE', 'انتظار موافقات رقابية', false, 2),
('HOLD_TYPE', 'انتظار ميعاد كشف', false, 3),
('HOLD_TYPE', 'انتظار نتيجة تحليل', false, 4),
('HOLD_TYPE', 'انتظار تأشيرة إعفاءات', false, 5),
('HOLD_TYPE', 'انتظار قبول الضريبية', false, 6),
('HOLD_TYPE', 'انتظار السداد', false, 7),
('ATTACHMENT', 'الفاتورة التجارية', true, 1),
('ATTACHMENT', 'قائمة التعبئة', true, 2),
('ATTACHMENT', 'شهادة المنشأ', true, 3),
('ATTACHMENT', 'البوليصة', true, 4),
('ATTACHMENT', 'EUR 1', false, 5),
('EXAM_CHECK', 'علم وزن', true, 1),
('EXAM_CHECK', 'كشف استخلاص', true, 2),
('EXAM_CHECK', 'حجز عينة', true, 3),
('EXAM_CHECK', 'نتيجة تحليل', false, 4),
('EXAM_CHECK', 'تحليل بضاعة حاضرة', false, 5),
('DOC_CHECK', 'محضر', true, 1),
('DOC_CHECK', 'نموذج 4', false, 2),
('DOC_CHECK', 'كتالوج', false, 3),
('DOC_CHECK', 'فاتورة استثمار', false, 4),
('DOC_CHECK', 'تعهد', false, 5)
ON CONFLICT DO NOTHING;
