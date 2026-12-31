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

let mockGroupByRows: Array<{
  status: string;
  _count: { _all: number };
  _sum: { amountKobo: bigint | null };
}> = [];

const originalLoad = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
const mockPrisma: Record<string, unknown> = {
  disbursementRequest: {
    findMany: async () => [],
    count: async () => 0,
    groupBy: async () => mockGroupByRows,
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
const WalletService = require("../src/modules/wallet/wallet.service").default as typeof import("../src/modules/wallet/wallet.service").default;

after(() => {
  (Module as unknown as { _load: (...args: unknown[]) => unknown })._load = originalLoad;
});

beforeEach(() => {
  mockGroupByRows = [];
});

test("WalletService.listWithdrawals computes BigInt Kobo analytics including processed and total requested amounts", async () => {
  mockGroupByRows = [
    { status: "PENDING", _count: { _all: 3 }, _sum: { amountKobo: 1500000n } },
    { status: "APPROVED", _count: { _all: 2 }, _sum: { amountKobo: 2000000n } },
    { status: "TRANSFERRED", _count: { _all: 4 }, _sum: { amountKobo: 3500000n } },
    { status: "COMPLETED", _count: { _all: 5 }, _sum: { amountKobo: 6500000n } },
    { status: "REJECTED", _count: { _all: 1 }, _sum: { amountKobo: 500000n } },
  ];

  const result = await WalletService.listWithdrawals("PENDING", 1, 10);

  assert.deepEqual(result.counts, {
    PENDING: 3,
    APPROVED: 2,
    TRANSFERRED: 4,
    COMPLETED: 5,
    REJECTED: 1,
  });

  assert.deepEqual(result.analytics, {
    totalRequestedKobo: "14000000",
    pendingKobo: "1500000",
    approvedKobo: "2000000",
    processedKobo: "10000000",
    rejectedKobo: "500000",
  });
});

test("WalletService.listWithdrawals handles empty rows and null sums cleanly", async () => {
  mockGroupByRows = [
    { status: "PENDING", _count: { _all: 0 }, _sum: { amountKobo: null } },
  ];

  const result = await WalletService.listWithdrawals(undefined, 1, 10);

  assert.deepEqual(result.analytics, {
    totalRequestedKobo: "0",
    pendingKobo: "0",
    approvedKobo: "0",
    processedKobo: "0",
    rejectedKobo: "0",
  });
});
