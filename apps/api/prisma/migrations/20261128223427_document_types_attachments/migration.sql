-- AlterTable
ALTER TABLE "shipment_documents" ADD COLUMN     "type_id" INTEGER;

-- CreateTable
CREATE TABLE "shipment_document_types" (
    "id" SERIAL NOT NULL,
    "section" "DocumentSection" NOT NULL,
    "name" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "direction" "Direction",
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_document_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_attachments" (
    "id" SERIAL NOT NULL,
    "doc_type" TEXT NOT NULL,
    "doc_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "public_id" TEXT NOT NULL,
    "local_key" TEXT,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploaded_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "deleted_by" INTEGER,

    CONSTRAINT "finance_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shipment_document_types_section_name_key" ON "shipment_document_types"("section", "name");

-- CreateIndex
CREATE INDEX "finance_attachments_doc_type_doc_id_idx" ON "finance_attachments"("doc_type", "doc_id");

-- AddForeignKey
ALTER TABLE "shipment_documents" ADD CONSTRAINT "shipment_documents_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "shipment_document_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_attachments" ADD CONSTRAINT "finance_attachments_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_attachments" ADD CONSTRAINT "finance_attachments_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- a first list to start from: none required until the office says so
INSERT INTO "shipment_document_types" ("section", "name", "sort_order") VALUES
  ('SHIPPING_AGENCY', 'بوليصة الشحن', 1),
  ('SHIPPING_AGENCY', 'إذن التسليم (D/O)', 2),
  ('SHIPPING_AGENCY', 'فاتورة التوكيل الملاحي', 3),
  ('CUSTOMS', 'الفاتورة التجارية', 1),
  ('CUSTOMS', 'قائمة التعبئة', 2),
  ('CUSTOMS', 'شهادة المنشأ', 3),
  ('CUSTOMS', 'الشهادة الجمركية', 4),
  ('CUSTOMS', 'إيصال سداد الرسوم', 5),
  ('TRANSPORT', 'بوليصة النقل', 1),
  ('TRANSPORT', 'إذن الخروج', 2),
  ('SCANS', 'سكان المستندات', 1)
ON CONFLICT DO NOTHING;
