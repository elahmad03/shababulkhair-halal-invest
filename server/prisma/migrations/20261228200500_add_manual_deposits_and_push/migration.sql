-- CreateEnum
CREATE TYPE "manual_deposit_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "manual_deposit_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount_kobo" BIGINT NOT NULL,
    "sender_name" VARCHAR(150),
    "transfer_reference" VARCHAR(150),
    "receipt_file_name" VARCHAR(255) NOT NULL,
    "receipt_mime_type" VARCHAR(100) NOT NULL,
    "receipt_original_name" VARCHAR(255) NOT NULL,
    "receipt_size_bytes" INTEGER NOT NULL,
    "bank_name" VARCHAR(120) NOT NULL,
    "account_number" VARCHAR(30) NOT NULL,
    "account_name" VARCHAR(200) NOT NULL,
    "status" "manual_deposit_status" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "admin_note" TEXT,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ,
    "transaction_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "manual_deposit_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "manual_deposit_requests_transaction_id_key" ON "manual_deposit_requests"("transaction_id");

-- CreateIndex
CREATE INDEX "manual_deposit_requests_user_id_status_idx" ON "manual_deposit_requests"("user_id", "status");

-- CreateIndex
CREATE INDEX "manual_deposit_requests_status_created_at_idx" ON "manual_deposit_requests"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions"("user_id");

-- AddForeignKey
ALTER TABLE "manual_deposit_requests" ADD CONSTRAINT "manual_deposit_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_deposit_requests" ADD CONSTRAINT "manual_deposit_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_deposit_requests" ADD CONSTRAINT "manual_deposit_requests_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
