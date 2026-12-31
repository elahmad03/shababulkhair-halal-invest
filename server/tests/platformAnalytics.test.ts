import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import Module from "node:module";
import http from "node:http";
import express from "express";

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

let mockCycles: Array<Record<string, unknown>> = [];
let mockTransactions: Array<Record<string, unknown>> = [];
let mockLedgerEntries: Array<Record<string, unknown>> = [];

const originalLoad = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
const mockPrisma: Record<string, unknown> = {
  wallet: {
    aggregate: async () => ({
      _sum: { balanceKobo: 5000000n, lockedBalanceKobo: 15000000n },
    }),
  },
  user: {
    groupBy: async () => [
      { role: "MEMBER", status: "ACTIVE", isEmailVerified: true, _count: { _all: 12 } },
      { role: "MEMBER", status: "ACTIVE", isEmailVerified: false, _count: { _all: 3 } },
      { role: "COMMITTEE", status: "ACTIVE", isEmailVerified: true, _count: { _all: 2 } },
      { role: "ADMIN", status: "ACTIVE", isEmailVerified: true, _count: { _all: 1 } },
    ],
  },
  kycProfile: {
    groupBy: async () => [
      { kycStatus: "VERIFIED", _count: { _all: 10 } },
      { kycStatus: "PENDING_REVIEW", _count: { _all: 3 } },
      { kycStatus: "REJECTED", _count: { _all: 1 } },
    ],
  },
  shareholderInvestment: {
    groupBy: async () => [{ userId: "u1" }, { userId: "u2" }, { userId: "u3" }],
  },
  investmentCycle: {
    findMany: async () => mockCycles,
  },
  transaction: {
    findMany: async () => mockTransactions,
  },
  organizationalLedger: {
    findMany: async () => mockLedgerEntries,
    findFirst: async () =>
      mockLedgerEntries.length > 0
        ? { runningBalanceKobo: mockLedgerEntries[mockLedgerEntries.length - 1].runningBalanceKobo }
        : null,
  },
  disbursementRequest: {
    groupBy: async () => [
      { status: "PENDING", _count: { _all: 2 }, _sum: { amountKobo: 400000n } },
      { status: "COMPLETED", _count: { _all: 4 }, _sum: { amountKobo: 2100000n } },
    ],
  },
  emergencyDisbursementRequest: {
    groupBy: async () => [
      { status: "TRANSFERRED", _count: { _all: 1 }, _sum: { amountKobo: 300000n } },
    ],
  },
  manualDepositRequest: {
    groupBy: async () => [
      { status: "PENDING", _count: { _all: 1 }, _sum: { amountKobo: 1000000n } },
      { status: "APPROVED", _count: { _all: 5 }, _sum: { amountKobo: 8000000n } },
    ],
  },
  deceasedUserClaim: {
    groupBy: async () => [{ status: "PENDING_REVIEW", _count: { _all: 1 } }],
  },
};

const mockRedisService = {
  isTokenJtiBlacklisted: async () => false,
};

(Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown })._load = function (
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request.endsWith("/config/prisma") || request === "../../config/prisma") {
    return { prisma: mockPrisma };
  }
  if (request.endsWith("/services/redis.service") || request === "../../services/redis.service") {
    return { __esModule: true, default: mockRedisService };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const DashboardService = require("../src/modules/dashboard/dashboard.service").default as typeof import("../src/modules/dashboard/dashboard.service").default;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { adminDashboardRoutes } = require("../src/modules/dashboard/dashboard.routes") as typeof import("../src/modules/dashboard/dashboard.routes");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { signAccessToken } = require("../src/utils/jwt") as typeof import("../src/utils/jwt");

after(() => {
  (Module as unknown as { _load: (...args: unknown[]) => unknown })._load = originalLoad;
});

beforeEach(() => {
  mockCycles = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      cycleName: "Cycle 1",
      status: "COMPLETED",
      totalProfitRealizedKobo: 3000000n,
      investorProfitPoolKobo: 2700000n,
      orgProfitShareKobo: 300000n,
      investments: [
        { amountInvestedKobo: 10000000n, sharesAllocated: 100n, profitEarnedKobo: 2700000n },
      ],
      businessVentures: [
        {
          id: "v-1",
          companyName: "Halal Agro Ltd",
          status: "LIQUIDATED",
          allocatedAmountKobo: 9000000n,
          expectedProfitKobo: 2500000n,
          profitRealizedKobo: 3000000n,
        },
      ],
      profitDistribution: {
        totalProfitKobo: 3000000n,
        investorProfitPoolKobo: 2700000n,
        orgProfitShareKobo: 300000n,
      },
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      cycleName: "Cycle 2",
      status: "ACTIVE",
      totalProfitRealizedKobo: 0n,
      investorProfitPoolKobo: 0n,
      orgProfitShareKobo: 0n,
      investments: [
        { amountInvestedKobo: 5000000n, sharesAllocated: 50n, profitEarnedKobo: 0n },
      ],
      businessVentures: [
        {
          id: "v-2",
          companyName: "Madina Logistics",
          status: "OPERATING",
          allocatedAmountKobo: 4000000n,
          expectedProfitKobo: 1000000n,
          profitRealizedKobo: 500000n,
        },
      ],
      profitDistribution: null,
    },
  ];

  mockTransactions = [
    {
      transactionType: "DEPOSIT",
      amountKobo: 8000000n,
      createdAt: new Date("2026-11-15T10:00:00Z"),
    },
    {
      transactionType: "SHARE_PURCHASE",
      amountKobo: 5000000n,
      createdAt: new Date("2026-11-18T10:00:00Z"),
    },
    {
      transactionType: "PROFIT_DISTRIBUTION",
      amountKobo: 2700000n,
      createdAt: new Date("2026-12-05T10:00:00Z"),
    },
    {
      transactionType: "WITHDRAWAL",
      amountKobo: 2100000n,
      createdAt: new Date("2026-12-10T10:00:00Z"),
    },
  ];

  mockLedgerEntries = [
    {
      entryType: "INCOME",
      amountKobo: 300000n,
      runningBalanceKobo: 300000n,
      date: new Date("2026-12-05T10:00:00Z"),
    },
    {
      entryType: "EXPENSE",
      amountKobo: 50000n,
      runningBalanceKobo: 250000n,
      date: new Date("2026-12-12T10:00:00Z"),
    },
  ];
});

test("DashboardService.getPlatformAnalytics aggregates KPIs, cashflow, cycles, ledger, and operations in Kobo precision", async () => {
  const analytics = await DashboardService.getPlatformAnalytics({ range: "12m" });

  assert.equal(analytics.summary.totalAumKobo, "20000000");
  assert.equal(analytics.summary.spendableWalletKobo, "5000000");
  assert.equal(analytics.summary.lockedWalletKobo, "15000000");
  assert.equal(analytics.summary.totalCapitalInvestedKobo, "15000000");
  assert.equal(analytics.summary.totalProfitDistributedKobo, "3500000");
  assert.equal(analytics.summary.netLedgerBalanceKobo, "250000");
  assert.equal(analytics.summary.totalUsers, 18);
  assert.equal(analytics.summary.verifiedKycUsers, 10);
  assert.equal(analytics.memberBreakdown.kycStatus.NOT_SUBMITTED, 4);

  assert.equal(analytics.cashflowSeries.length, 2);
  assert.equal(analytics.cashflowSeries[0].depositsKobo, "8000000");
  assert.equal(analytics.cashflowSeries[0].depositsNaira, 80000);
  assert.equal(analytics.cashflowSeries[1].withdrawalsKobo, "2100000");

  assert.equal(analytics.cyclePerformance.length, 2);
  assert.equal(analytics.venturesReport.length, 2);
  assert.equal(analytics.venturesReport[0].roiPercentage, 33.33);

  assert.equal(analytics.ledgerSeries.length, 1);
  assert.equal(analytics.ledgerSeries[0].incomeKobo, "300000");
  assert.equal(analytics.ledgerSeries[0].expenseKobo, "50000");

  const processedWithdrawal = analytics.operationsPipeline.withdrawals.find(
    (w) => w.status === "Processed"
  );
  assert.equal(processedWithdrawal?.count, 5);
  assert.equal(processedWithdrawal?.amountKobo, "2400000");
});

test("DashboardService.getPlatformAnalytics scopes cyclePerformance and venturesReport when cycleId is provided", async () => {
  const analytics = await DashboardService.getPlatformAnalytics({
    range: "all",
    cycleId: "11111111-1111-4111-8111-111111111111",
  });

  assert.equal(analytics.cyclePerformance.length, 1);
  assert.equal(analytics.cyclePerformance[0].cycleName, "Cycle 1");
  assert.equal(analytics.venturesReport.length, 1);
  assert.equal(analytics.filters.availableCycles.length, 2);
});

test("GET /api/v1/admin/dashboard/analytics enforces ADMIN authorization and validates query params", async () => {
  const app = express();
  app.use("/api/v1/admin/dashboard", adminDashboardRoutes);

  const memberToken = signAccessToken({
    userId: "member-1",
    email: "member@example.com",
    role: "MEMBER",
    jti: "jti-m",
  });
  const adminToken = signAccessToken({
    userId: "admin-1",
    email: "admin@example.com",
    role: "ADMIN",
    jti: "jti-a",
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Unexpected address");
    }
    const base = `http://127.0.0.1:${address.port}/api/v1/admin/dashboard/analytics`;

    assert.equal((await fetch(base)).status, 401);
    assert.equal(
      (await fetch(base, { headers: { Authorization: `Bearer ${memberToken}` } })).status,
      403
    );
    assert.equal(
      (
        await fetch(`${base}?range=invalid`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status,
      400
    );

    const okRes = await fetch(`${base}?range=90d`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as { success: boolean; data: { summary: { totalAumKobo: string } } };
    assert.equal(body.success, true);
    assert.equal(body.data.summary.totalAumKobo, "20000000");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
