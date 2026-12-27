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

let capturedFindManyArgs: Record<string, unknown> | null = null;
let capturedCountArgs: Record<string, unknown> | null = null;
let mockUsersResult: unknown[] = [];

const originalLoad = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
const mockPrisma: Record<string, unknown> = {
  user: {
    findMany: async (args: Record<string, unknown>) => {
      capturedFindManyArgs = args;
      return mockUsersResult;
    },
    count: async (args: Record<string, unknown>) => {
      capturedCountArgs = args;
      return mockUsersResult.length;
    },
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
const UserService = require("../src/modules/user/user.service").default as typeof import("../src/modules/user/user.service").default;

after(() => {
  (Module as unknown as { _load: (...args: unknown[]) => unknown })._load = originalLoad;
});

beforeEach(() => {
  capturedFindManyArgs = null;
  capturedCountArgs = null;
  mockUsersResult = [];
});

test("UserService.listUsers handles multi-word name search and aggregates wallet & investment kobo", async () => {
  mockUsersResult = [
    {
      id: "user-1",
      firstName: "Ahmad",
      lastName: "Bello",
      email: "ahmad@example.com",
      phoneNumber: "+2348012345678",
      role: "MEMBER",
      status: "ACTIVE",
      isEmailVerified: true,
      createdAt: new Date("2026-01-10T00:00:00Z"),
      kycProfiles: [{ kycStatus: "VERIFIED", updatedAt: new Date("2026-01-11T00:00:00Z") }],
      wallet: { balanceKobo: 250000n, lockedBalanceKobo: 50000n },
      investments: [
        { id: "inv-1", amountInvestedKobo: 100000n, profitEarnedKobo: 15000n },
        { id: "inv-2", amountInvestedKobo: 200000n, profitEarnedKobo: 25000n },
      ],
    },
  ];

  const result = await UserService.listUsers({
    page: 1,
    limit: 10,
    search: "Ahmad Bello",
    kycStatus: "VERIFIED",
    status: "ACTIVE",
    role: "MEMBER",
    isEmailVerified: "true",
    sortBy: "name",
    sortOrder: "asc",
  });

  const where = (capturedFindManyArgs as { where: Record<string, unknown> }).where;
  assert.ok(Array.isArray(where.OR));
  assert.deepEqual(where.kycProfiles, {
    some: { isActive: true, kycStatus: "VERIFIED" },
  });
  assert.equal(where.status, "ACTIVE");
  assert.equal(where.role, "MEMBER");
  assert.equal(where.isEmailVerified, true);
  assert.deepEqual(capturedCountArgs?.where, where);

  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].totalInvestedKobo, 300000n);
  assert.equal(result.data[0].totalProfitEarnedKobo, 40000n);
  assert.deepEqual(result.data[0].wallet, {
    balanceKobo: 250000n,
    lockedBalanceKobo: 50000n,
  });
});

test("UserService.listUsers NOT_SUBMITTED kycStatus matches users with no KYC profile or active NOT_SUBMITTED without clobbering search OR", async () => {
  await UserService.listUsers({
    page: 1,
    limit: 10,
    search: "amina",
    kycStatus: "NOT_SUBMITTED",
  });

  const where = (capturedFindManyArgs as { where: Record<string, unknown> }).where;
  assert.ok(Array.isArray(where.OR), "search OR should be preserved");
  assert.deepEqual(where.AND, [
    {
      OR: [
        { kycProfiles: { none: {} } },
        { kycProfiles: { some: { isActive: true, kycStatus: "NOT_SUBMITTED" } } },
      ],
    },
  ]);
});
