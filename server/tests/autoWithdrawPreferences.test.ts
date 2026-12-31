import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import Module from "node:module";

const envDefaults: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "5000",
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  REDIS_HOST: "localhost",
  REDIS_PORT: "6379",
  REDIS_PASSWORD: "test",
  JWT_ACCESS_TOKEN_SECRET: "test-access-secret",
  JWT_ACCESS_TOKEN_EXPIRES_IN: "15m",
  JWT_REFRESH_TOKEN_SECRET: "test-refresh-secret",
  JWT_REFRESH_TOKEN_EXPIRES_IN: "7d",
  CLIENT_ORIGIN: "http://localhost:3000",
  ORIGIN_URL: "http://localhost:3000",
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "465",
  SMTP_USER: "test@example.com",
  SMTP_PASS: "test",
  CLOUDINARY_CLOUD_NAME: "test",
  CLOUDINARY_API_KEY: "test",
  CLOUDINARY_API_SECRET: "test",
  PAYSTACK_PUBLIC_KEY: "pk_test_123",
  PAYSTACK_SECRET_KEY: "sk_test_123",
};

for (const [key, val] of Object.entries(envDefaults)) {
  if (!process.env[key]) {
    process.env[key] = val;
  }
}

const originalLoad = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
const mockPrisma: Record<string, unknown> = {
  userPreference: {
    findUnique: async () => null,
  },
  $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
    throw new Error("mockPrisma.$transaction not configured");
  },
};

(Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown })._load = function (
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request.endsWith("/config/prisma") || request === "../../config/prisma") {
    return { prisma: mockPrisma };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const PreferenceService = require("../src/modules/user/preference.service").default as typeof import("../src/modules/user/preference.service").default;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { updatePreferenceSchema } = require("../src/modules/user/preference.validation") as typeof import("../src/modules/user/preference.validation");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createBankAccountSchema } = require("../src/modules/user/bankAccount.validation") as typeof import("../src/modules/user/bankAccount.validation");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { BadRequestError } = require("../src/utils/errors") as typeof import("../src/utils/errors");

after(() => {
  (Module as unknown as { _load: (...args: unknown[]) => unknown })._load = originalLoad;
});

beforeEach(() => {
  (mockPrisma.userPreference as { findUnique: () => Promise<unknown> }).findUnique = async () => null;
});

test("PreferenceService.getPreferences defaults autoReinvest and autoWithdrawProfit to false", async () => {
  const prefs = await PreferenceService.getPreferences("user-1");
  assert.deepEqual(prefs, {
    autoReinvest: false,
    autoWithdrawProfit: false,
    autoWithdrawBankAccountId: null,
    autoWithdrawBankAccount: null,
  });
});

test("PreferenceService.updatePreferences rejects enabling autoWithdrawProfit when user has no bank account", async () => {
  mockPrisma.$transaction = async <T>(fn: (tx: unknown) => Promise<T>) =>
    fn({
      userPreference: {
        findUnique: async () => null,
      },
      bankAccount: {
        findFirst: async () => null,
      },
    });

  await assert.rejects(
    () => PreferenceService.updatePreferences("user-1", { autoWithdrawProfit: true }),
    BadRequestError
  );
});

test("PreferenceService.updatePreferences enables autoWithdrawProfit using default bank account", async () => {
  let upsertArgs: Record<string, unknown> | null = null;
  const bank = {
    id: "bank-1",
    bankName: "GTBank",
    accountNumber: "0123456789",
    accountName: "Test User",
    isDefault: true,
  };

  mockPrisma.$transaction = async <T>(fn: (tx: unknown) => Promise<T>) =>
    fn({
      userPreference: {
        findUnique: async () => null,
        upsert: async (args: Record<string, unknown>) => {
          upsertArgs = args;
          return {
            autoReinvest: false,
            autoWithdrawProfit: true,
            autoWithdrawBankAccountId: bank.id,
            autoWithdrawBankAccount: bank,
          };
        },
      },
      bankAccount: {
        findFirst: async () => bank,
      },
    });

  const res = await PreferenceService.updatePreferences("user-1", { autoWithdrawProfit: true });
  assert.equal(res.autoWithdrawProfit, true);
  assert.equal(res.autoWithdrawBankAccountId, "bank-1");
  assert.equal(res.autoReinvest, false);
  assert.ok(upsertArgs);
});

test("validation schemas enforce bank account digits and preference payload non-empty", () => {
  assert.throws(() => updatePreferenceSchema.parse({}));
  assert.doesNotThrow(() => updatePreferenceSchema.parse({ autoWithdrawProfit: true }));
  assert.doesNotThrow(() => updatePreferenceSchema.parse({ autoReinvest: true }));

  assert.throws(() =>
    createBankAccountSchema.parse({
      bankName: "GTBank",
      accountNumber: "12345abcde",
      accountName: "Test User",
    })
  );
  assert.doesNotThrow(() =>
    createBankAccountSchema.parse({
      bankName: "GTBank",
      accountNumber: "0123456789",
      accountName: "Test User",
    })
  );
});

test("PreferenceService.updatePreferences uses Serializable isolation, partial update, and retries on P2034", async () => {
  let seenIsolationLevel: string | undefined;
  let capturedUpdate: Record<string, unknown> | undefined;
  let attempts = 0;

  mockPrisma.$transaction = async <T>(
    fn: (tx: unknown) => Promise<T>,
    options?: { isolationLevel?: string }
  ) => {
    attempts += 1;
    seenIsolationLevel = options?.isolationLevel;

    if (attempts === 1) {
      const err = new Error("Serialization failure") as Error & { code?: string };
      err.code = "P2034";
      throw err;
    }

    return fn({
      userPreference: {
        findUnique: async () => ({
          autoReinvest: false,
          autoWithdrawProfit: false,
          autoWithdrawBankAccountId: "bank-1",
        }),
        upsert: async (args: { update: Record<string, unknown> }) => {
          capturedUpdate = args.update;
          return {
            autoReinvest: true,
            autoWithdrawProfit: false,
            autoWithdrawBankAccountId: "bank-1",
            autoWithdrawBankAccount: {
              id: "bank-1",
              bankName: "GTBank",
              accountNumber: "0123456789",
              accountName: "Test User",
              isDefault: true,
            },
          };
        },
      },
      bankAccount: {
        findFirst: async () => ({ id: "bank-1" }),
      },
    });
  };

  const res = await PreferenceService.updatePreferences("user-1", {
    autoReinvest: true,
  });

  assert.equal(attempts, 2);
  assert.equal(seenIsolationLevel, "Serializable");
  assert.deepEqual(capturedUpdate, { autoReinvest: true });
  assert.equal(res.autoReinvest, true);
  assert.equal(res.autoWithdrawProfit, false);
});
