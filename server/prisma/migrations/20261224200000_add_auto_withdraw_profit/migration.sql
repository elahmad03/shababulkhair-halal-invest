-- AlterTable
ALTER TABLE "user_preferences"
  ALTER COLUMN "auto_reinvest" SET DEFAULT false,
  ADD COLUMN "auto_withdraw_profit" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "auto_withdraw_bank_account_id" UUID;

-- AddForeignKey
ALTER TABLE "user_preferences"
  ADD CONSTRAINT "user_preferences_auto_withdraw_bank_account_id_fkey"
  FOREIGN KEY ("auto_withdraw_bank_account_id")
  REFERENCES "bank_accounts"("id")
  ON DELETE SET NULL
  ON UPDATE CASCADE;
