-- AlterTable: convert transactions.transaction_ref from UUID to VARCHAR(64) for SAHBA-* references
ALTER TABLE "transactions"
  ALTER COLUMN "transaction_ref" DROP DEFAULT,
  ALTER COLUMN "transaction_ref" TYPE VARCHAR(64) USING "transaction_ref"::text;
