import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import Module from "node:module";
import {
  AccountStatus,
  CycleStatus,
  DisbursementStatus,
  DisbursementType,
  DistributionStatus,
  LedgerEntryType,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";

// Provide safe test defaults before config/envalid validates environment variables.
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

// Intercept infrastructure modules (Redis, BullMQ queue, Nodemailer) so unit tests
// never open external network sockets or require live services.
const originalLoad = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
const mockPrisma = {
  $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
    throw new Error("mockPrisma.$transaction not configured for this test");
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
  if (request.endsWith("/config/redis") || request === "../../config/redis") {
    return {
      default: { ping: async () => "PONG", disconnect: () => {} },
      bullmqRedis: { disconnect: () => {} },
    };
  }
  if (request.endsWith("/jobs/queues/autoInvest.queue") || request === "../../jobs/queues/autoInvest.queue") {
    return { autoInvestQueue: { add: async () => ({ id: "mock-job" }) } };
  }
  if (request.endsWith("/config/mailer") || request === "../../config/mailer") {
    return { transporter: { sendMail: async () => ({}) } };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// Load modules under test after stubs are registered
// eslint-disable-next-line @typescript-eslint/no-require-imports
const CycleService = require("../src/modules/cycles/cycle.service").default as typeof import("../src/modules/cycles/cycle.service").default;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { distributeProfitSchema } = require("../src/modules/cycles/cycle.validation") as typeof import("../src/modules/cycles/cycle.validation");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { calculatePayouts } = require("../src/modules/cycles/cycle.domain") as typeof import("../src/modules/cycles/cycle.domain");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { BadRequestError, ConflictError, NotFoundError } = require("../src/utils/errors") as typeof import("../src/utils/errors");

after(() => {
  (Module as unknown as { _load: (...args: unknown[]) => unknown })._load = originalLoad;
});

interface MockCycleData {
  id: string;
  cycleName: string;
  status: CycleStatus;
  profitDistributionStatus: DistributionStatus;
  totalProfitRealizedKobo: bigint;
  investments: Array<{
    id: string;
    userId: string;
    amountInvestedKobo: bigint;
    sharesAllocated: bigint;
  }>;
  businessVentures: Array<{
    id: string;
    profitRealizedKobo: bigint;
  }>;
}

interface MockAutoWithdrawUser {
  id: string;
  status: AccountStatus;
  preferences: {
    autoWithdrawProfit: boolean;
    autoWithdrawBankAccount: {
      id: string;
      bankName: string;
      accountNumber: string;
    } | null;
  } | null;
  kycProfiles: Array<{ id: string }>;
  bankAccounts: Array<{
    id: string;
    bankName: string;
    accountNumber: string;
  }>;
}

interface TxRecorder {
  shareholderUpdates: Array<{ id: string; incrementKobo: bigint }>;
  walletCredits: Array<{ userId: string; incrementKobo: bigint }>;
  walletLocks: Array<{ userId: string; amountKobo: bigint }>;
  transactionsCreated: Array<Record<string, unknown>>;
  disbursementRequestsCreated: Array<Record<string, unknown>>;
  notificationsCreated: Array<Record<string, unknown>>;
  distributionCreated: Record<string, unknown> | null;
  distributionItemsCreated: Array<Record<string, unknown>>;
  ledgerEntriesCreated: Array<Record<string, unknown>>;
  cycleUpdates: Array<Record<string, unknown>>;
}

function buildMockTx(opts: {
  cycle: MockCycleData | null;
  existingDistribution?: { id: string } | null;
  lastLedgerBalanceKobo?: bigint | null;
  autoWithdrawUsers?: MockAutoWithdrawUser[];
}) {
  const recorder: TxRecorder = {
    shareholderUpdates: [],
    walletCredits: [],
    walletLocks: [],
    transactionsCreated: [],
    disbursementRequestsCreated: [],
    notificationsCreated: [],
    distributionCreated: null,
    distributionItemsCreated: [],
    ledgerEntriesCreated: [],
    cycleUpdates: [],
  };

  const tx = {
    investmentCycle: {
      findUnique: async () => opts.cycle,
      update: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.cycleUpdates.push(data);
        return {
          ...opts.cycle,
          ...data,
        };
      },
    },
    profitDistribution: {
      findUnique: async () => opts.existingDistribution ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.distributionCreated = data;
        return {
          id: "dist-1",
          ...data,
        };
      },
    },
    user: {
      findMany: async () => opts.autoWithdrawUsers ?? [],
    },
    shareholderInvestment: {
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { profitEarnedKobo: { increment: bigint } };
      }) => {
        recorder.shareholderUpdates.push({
          id: where.id,
          incrementKobo: data.profitEarnedKobo.increment,
        });
        return {};
      },
    },
    wallet: {
      update: async ({
        where,
        data,
      }: {
        where: { userId: string };
        data: {
          balanceKobo?: { increment?: bigint; decrement?: bigint };
          lockedBalanceKobo?: { increment?: bigint };
        };
      }) => {
        if (data.balanceKobo?.increment !== undefined) {
          recorder.walletCredits.push({
            userId: where.userId,
            incrementKobo: data.balanceKobo.increment,
          });
        }
        if (data.lockedBalanceKobo?.increment !== undefined) {
          recorder.walletLocks.push({
            userId: where.userId,
            amountKobo: data.lockedBalanceKobo.increment,
          });
        }
        return {};
      },
    },
    transaction: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.transactionsCreated.push(data);
        return { id: `tx-${recorder.transactionsCreated.length}`, ...data };
      },
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        recorder.transactionsCreated.push(...data);
        return { count: data.length };
      },
    },
    disbursementRequest: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.disbursementRequestsCreated.push(data);
        return { id: `dr-${recorder.disbursementRequestsCreated.length}`, ...data };
      },
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        recorder.disbursementRequestsCreated.push(...data);
        return { count: data.length };
      },
    },
    notification: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.notificationsCreated.push(data);
        return { id: `notif-${recorder.notificationsCreated.length}`, ...data };
      },
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        recorder.notificationsCreated.push(...data);
        return { count: data.length };
      },
    },
    profitDistributionItem: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.distributionItemsCreated.push(data);
        return { id: `item-${recorder.distributionItemsCreated.length}`, ...data };
      },
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        recorder.distributionItemsCreated.push(...data);
        return { count: data.length };
      },
    },
    organizationalLedger: {
      findFirst: async () =>
        opts.lastLedgerBalanceKobo !== undefined && opts.lastLedgerBalanceKobo !== null
          ? { runningBalanceKobo: opts.lastLedgerBalanceKobo }
          : null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recorder.ledgerEntriesCreated.push(data);
        return { id: "ledger-1", ...data };
      },
    },
  };

  return { tx, recorder };
}

beforeEach(() => {
  mockPrisma.$transaction = async () => {
    throw new Error("mockPrisma.$transaction not configured for this test");
  };
});

// ─── 1. Validation Schema Tests ──────────────────────────────────────────────

test("distributeProfitSchema accepts integer and 2-decimal percentages", () => {
  const res1 = distributeProfitSchema.parse({
    investorProfitPercentage: 80,
    totalProfitNaira: 50000,
    notes: "Q4 cycle settlement",
  });
  assert.equal(res1.investorProfitPercentage, 80);

  const res2 = distributeProfitSchema.parse({
    investorProfitPercentage: 85.25,
    totalProfitKobo: 100000,
  });
  assert.equal(res2.investorProfitPercentage, 85.25);
  assert.equal(res2.totalProfitKobo, 100000);

  assert.equal(distributeProfitSchema.parse({ investorProfitPercentage: 0 }).investorProfitPercentage, 0);
  assert.equal(distributeProfitSchema.parse({ investorProfitPercentage: 100 }).investorProfitPercentage, 100);
});

test("distributeProfitSchema rejects invalid percentages and precision > 2 decimals", () => {
  assert.throws(() => distributeProfitSchema.parse({ investorProfitPercentage: -1 }));
  assert.throws(() => distributeProfitSchema.parse({ investorProfitPercentage: 100.01 }));
  assert.throws(() => distributeProfitSchema.parse({ investorProfitPercentage: 80.125 }));
  assert.throws(() => distributeProfitSchema.parse({ investorProfitPercentage: "80" }));
  assert.throws(() => distributeProfitSchema.parse({ investorProfitPercentage: 80, totalProfitNaira: 0 }));
});

// ─── 2. Domain Helper Tests ──────────────────────────────────────────────────

test("calculatePayouts splits proportionally and assigns rounding remainder cleanly", () => {
  const res = calculatePayouts({
    investments: [
      { userId: "u1", investmentId: "i1", sharesAllocated: 1n, amountInvestedKobo: 100_000n },
      { userId: "u2", investmentId: "i2", sharesAllocated: 1n, amountInvestedKobo: 100_000n },
      { userId: "u3", investmentId: "i3", sharesAllocated: 1n, amountInvestedKobo: 100_000n },
    ],
    totalProfitKobo: 100_000n,
    investorPercent: 80,
  });

  assert.equal(res.investorPoolKobo, 80_000n);
  assert.equal(res.orgShareKobo, 20_000n);
  const sumProfit = res.payouts.reduce((acc, p) => acc + p.profitKobo, 0n);
  assert.equal(sumProfit, res.investorPoolKobo);
  assert.equal(res.payouts[0].profitKobo, 26_666n);
  assert.equal(res.payouts[1].profitKobo, 26_666n);
  assert.equal(res.payouts[2].profitKobo, 26_668n);
});

test("calculatePayouts throws BadRequestError when total shares is zero", () => {
  assert.throws(
    () =>
      calculatePayouts({
        investments: [],
        totalProfitKobo: 100_000n,
        investorPercent: 80,
      }),
    BadRequestError
  );
});

// ─── 3. CycleService.distributeProfit Integration/Unit Tests ─────────────────

test("distributeProfit splits profit proportionally, routes remainder to largest investor, and updates org ledger", async () => {
  const cycle: MockCycleData = {
    id: "cycle-1",
    cycleName: "Cycle Alpha",
    status: CycleStatus.CLOSING,
    profitDistributionStatus: DistributionStatus.PENDING,
    totalProfitRealizedKobo: 0n,
    investments: [
      { id: "inv-small", userId: "user-1", amountInvestedKobo: 100_000n, sharesAllocated: 1n },
      { id: "inv-large", userId: "user-2", amountInvestedKobo: 200_000n, sharesAllocated: 2n },
    ],
    businessVentures: [
      { id: "v-1", profitRealizedKobo: 60_000n },
      { id: "v-2", profitRealizedKobo: 40_000n },
    ],
  };

  const { tx, recorder } = buildMockTx({
    cycle,
    lastLedgerBalanceKobo: 500_000n,
  });
  mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);

  // Total profit = 100_000 kobo (from ventures sum); 85.25% to investors = 85_250, 14.75% to org = 14_750
  // inv-small gets floor(85250 * 100000 / 300000) = 28416
  // inv-large gets floor(85250 * 200000 / 300000) = 56833 + remainder 1 = 56834
  const result = await CycleService.distributeProfit("cycle-1", "admin-1", {
    investorProfitPercentage: 85.25,
    notes: "Year-end distribution",
  });

  assert.equal(result.cycle.profitDistributionStatus, DistributionStatus.COMPLETED);
  assert.equal(result.cycle.totalProfitRealizedKobo, "100000");
  assert.equal(result.cycle.investorProfitPoolKobo, "85250");
  assert.equal(result.cycle.orgProfitShareKobo, "14750");

  // Distribution audit record
  assert.ok(recorder.distributionCreated);
  assert.equal(recorder.distributionCreated.authorisedById, "admin-1");
  assert.equal(String(recorder.distributionCreated.investorProfitPercentage), "85.25");
  assert.equal(String(recorder.distributionCreated.orgProfitPercentage), "14.75");
  assert.equal(recorder.distributionCreated.notes, "Year-end distribution");

  // Shareholder payouts sum exactly to investorPoolKobo
  assert.deepEqual(recorder.shareholderUpdates, [
    { id: "inv-small", incrementKobo: 28_416n },
    { id: "inv-large", incrementKobo: 56_834n },
  ]);
  assert.deepEqual(recorder.walletCredits, [
    { userId: "user-1", incrementKobo: 28_416n },
    { userId: "user-2", incrementKobo: 56_834n },
  ]);
  assert.equal(recorder.transactionsCreated.length, 2);
  assert.equal(recorder.transactionsCreated[0].transactionType, TransactionType.PROFIT_DISTRIBUTION);
  assert.equal(recorder.transactionsCreated[0].transactionStatus, TransactionStatus.COMPLETED);
  assert.equal(recorder.distributionItemsCreated.length, 2);

  // OrganizationalLedger running balance = 500_000 + 14_750 = 514_750
  assert.equal(recorder.ledgerEntriesCreated.length, 1);
  assert.equal(recorder.ledgerEntriesCreated[0].entryType, LedgerEntryType.INCOME);
  assert.equal(recorder.ledgerEntriesCreated[0].amountKobo, 14_750n);
  assert.equal(recorder.ledgerEntriesCreated[0].runningBalanceKobo, 514_750n);
  assert.equal(recorder.ledgerEntriesCreated[0].recordedById, "admin-1");
});

test("distributeProfit skips wallet & transaction creation for 0-kobo payouts while still recording item", async () => {
  const cycle: MockCycleData = {
    id: "cycle-tiny",
    cycleName: "Cycle Tiny",
    status: CycleStatus.CLOSING,
    profitDistributionStatus: DistributionStatus.PENDING,
    totalProfitRealizedKobo: 10n,
    investments: [
      { id: "inv-1", userId: "user-1", amountInvestedKobo: 1_000n, sharesAllocated: 1n },
      { id: "inv-2", userId: "user-2", amountInvestedKobo: 100_000n, sharesAllocated: 100n },
    ],
    businessVentures: [],
  };

  const { tx, recorder } = buildMockTx({ cycle, lastLedgerBalanceKobo: null });
  mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);

  await CycleService.distributeProfit("cycle-tiny", "admin-1", {
    investorProfitPercentage: 50, // investorPool = 5n -> user-1 floors to 0n, user-2 gets 5n
  });

  assert.deepEqual(recorder.shareholderUpdates, [
    { id: "inv-1", incrementKobo: 0n },
    { id: "inv-2", incrementKobo: 5n },
  ]);
  assert.deepEqual(recorder.walletCredits, [{ userId: "user-2", incrementKobo: 5n }]);
  assert.equal(recorder.transactionsCreated.length, 1);
  assert.equal(recorder.distributionItemsCreated.length, 2);
  assert.equal(recorder.ledgerEntriesCreated[0].runningBalanceKobo, 5n);
});

test("distributeProfit respects explicit totalProfitKobo and totalProfitNaira precedence over cycle/ventures", async () => {
  const cycle: MockCycleData = {
    id: "cycle-override",
    cycleName: "Cycle Override",
    status: CycleStatus.CLOSING,
    profitDistributionStatus: DistributionStatus.PENDING,
    totalProfitRealizedKobo: 999_000n,
    investments: [{ id: "inv-1", userId: "user-1", amountInvestedKobo: 100_000n, sharesAllocated: 1n }],
    businessVentures: [{ id: "v-1", profitRealizedKobo: 888_000n }],
  };

  const { tx, recorder } = buildMockTx({ cycle });
  mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);

  const resKobo = await CycleService.distributeProfit("cycle-override", "admin-1", {
    investorProfitPercentage: 100,
    totalProfitKobo: 25_000,
    totalProfitNaira: 500,
  });
  assert.equal(resKobo.cycle.totalProfitRealizedKobo, "25000");
  assert.equal(recorder.walletCredits[0].incrementKobo, 25_000n);

  const { tx: tx2 } = buildMockTx({ cycle });
  mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx2);
  const resNaira = await CycleService.distributeProfit("cycle-override", "admin-1", {
    investorProfitPercentage: 50,
    totalProfitNaira: 1_500,
  });
  assert.equal(resNaira.cycle.totalProfitRealizedKobo, "150000");
  assert.equal(resNaira.cycle.investorProfitPoolKobo, "75000");
  assert.equal(resNaira.cycle.orgProfitShareKobo, "75000");
});

test("distributeProfit shifts remainder to org share when cycle has zero investments", async () => {
  const cycle: MockCycleData = {
    id: "cycle-empty",
    cycleName: "Cycle Empty",
    status: CycleStatus.CLOSING,
    profitDistributionStatus: DistributionStatus.PENDING,
    totalProfitRealizedKobo: 10_000n,
    investments: [],
    businessVentures: [],
  };

  const { tx, recorder } = buildMockTx({ cycle, lastLedgerBalanceKobo: 1_000n });
  mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);

  const result = await CycleService.distributeProfit("cycle-empty", "admin-1", {
    investorProfitPercentage: 80,
  });

  assert.equal(result.cycle.investorProfitPoolKobo, "0");
  assert.equal(result.cycle.orgProfitShareKobo, "10000");
  assert.equal(recorder.walletCredits.length, 0);
  assert.equal(recorder.ledgerEntriesCreated[0].amountKobo, 10_000n);
  assert.equal(recorder.ledgerEntriesCreated[0].runningBalanceKobo, 11_000n);
});

test("distributeProfit rejects missing cycle, wrong status, duplicate distribution, and non-positive profit", async () => {
  // Missing cycle -> NotFoundError
  {
    const { tx } = buildMockTx({ cycle: null });
    mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);
    await assert.rejects(
      () => CycleService.distributeProfit("missing", "admin-1", { investorProfitPercentage: 80 }),
      NotFoundError
    );
  }

  // Non-CLOSING status -> BadRequestError
  {
    const { tx } = buildMockTx({
      cycle: {
        id: "c1",
        cycleName: "Active",
        status: CycleStatus.ACTIVE,
        profitDistributionStatus: DistributionStatus.PENDING,
        totalProfitRealizedKobo: 10_000n,
        investments: [],
        businessVentures: [],
      },
    });
    mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);
    await assert.rejects(
      () => CycleService.distributeProfit("c1", "admin-1", { investorProfitPercentage: 80 }),
      BadRequestError
    );
  }

  // Already COMPLETED -> ConflictError
  {
    const { tx } = buildMockTx({
      cycle: {
        id: "c2",
        cycleName: "Closing",
        status: CycleStatus.CLOSING,
        profitDistributionStatus: DistributionStatus.COMPLETED,
        totalProfitRealizedKobo: 10_000n,
        investments: [],
        businessVentures: [],
      },
    });
    mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);
    await assert.rejects(
      () => CycleService.distributeProfit("c2", "admin-1", { investorProfitPercentage: 80 }),
      ConflictError
    );
  }

  // Existing ProfitDistribution row -> ConflictError
  {
    const { tx } = buildMockTx({
      cycle: {
        id: "c3",
        cycleName: "Closing",
        status: CycleStatus.CLOSING,
        profitDistributionStatus: DistributionStatus.PENDING,
        totalProfitRealizedKobo: 10_000n,
        investments: [],
        businessVentures: [],
      },
      existingDistribution: { id: "dist-existing" },
    });
    mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);
    await assert.rejects(
      () => CycleService.distributeProfit("c3", "admin-1", { investorProfitPercentage: 80 }),
      ConflictError
    );
  }

  // Zero profit -> BadRequestError
  {
    const { tx } = buildMockTx({
      cycle: {
        id: "c4",
        cycleName: "Zero",
        status: CycleStatus.CLOSING,
        profitDistributionStatus: DistributionStatus.PENDING,
        totalProfitRealizedKobo: 0n,
        investments: [],
        businessVentures: [],
      },
    });
    mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);
    await assert.rejects(
      () => CycleService.distributeProfit("c4", "admin-1", { investorProfitPercentage: 80 }),
      BadRequestError
    );
  }
});

test("distributeProfit auto-withdraws entire profit for eligible opted-in users and notifies unverified/missing-bank users", async () => {
  const cycle: MockCycleData = {
    id: "cycle-auto-1",
    cycleName: "Cycle Auto",
    status: CycleStatus.CLOSING,
    profitDistributionStatus: DistributionStatus.PENDING,
    totalProfitRealizedKobo: 100_000n,
    investments: [
      { id: "inv-1", userId: "user-eligible", amountInvestedKobo: 100_000n, sharesAllocated: 1n },
      { id: "inv-2", userId: "user-unverified", amountInvestedKobo: 100_000n, sharesAllocated: 1n },
      { id: "inv-3", userId: "user-nobank", amountInvestedKobo: 100_000n, sharesAllocated: 1n },
      { id: "inv-4", userId: "user-opted-out", amountInvestedKobo: 100_000n, sharesAllocated: 1n },
    ],
    businessVentures: [],
  };

  const { tx, recorder } = buildMockTx({
    cycle,
    autoWithdrawUsers: [
      {
        id: "user-eligible",
        status: AccountStatus.ACTIVE,
        preferences: {
          autoWithdrawProfit: true,
          autoWithdrawBankAccount: {
            id: "bank-1",
            bankName: "GTBank",
            accountNumber: "0123456789",
          },
        },
        kycProfiles: [{ id: "kyc-1" }],
        bankAccounts: [],
      },
      {
        id: "user-unverified",
        status: AccountStatus.ACTIVE,
        preferences: {
          autoWithdrawProfit: true,
          autoWithdrawBankAccount: {
            id: "bank-2",
            bankName: "Zenith Bank",
            accountNumber: "1122334455",
          },
        },
        kycProfiles: [],
        bankAccounts: [],
      },
      {
        id: "user-nobank",
        status: AccountStatus.ACTIVE,
        preferences: {
          autoWithdrawProfit: true,
          autoWithdrawBankAccount: null,
        },
        kycProfiles: [{ id: "kyc-3" }],
        bankAccounts: [],
      },
    ],
  });

  mockPrisma.$transaction = async <T>(fn: (txArg: unknown) => Promise<T>) => fn(tx);

  await CycleService.distributeProfit("cycle-auto-1", "admin-1", {
    investorProfitPercentage: 100, // 25_000n each
  });

  // Only user-eligible should get a locked balance & pending PROFIT_ONLY disbursement request
  assert.deepEqual(recorder.walletLocks, [
    { userId: "user-eligible", amountKobo: 25_000n },
  ]);
  assert.equal(recorder.disbursementRequestsCreated.length, 1);
  assert.deepEqual(recorder.disbursementRequestsCreated[0], {
    userId: "user-eligible",
    bankAccountId: "bank-1",
    amountKobo: 25_000n,
    disbursementType: DisbursementType.PROFIT_ONLY,
    relatedCycleId: "cycle-auto-1",
    status: DisbursementStatus.PENDING,
  });

  // Notifications: 1 success request + 2 skipped reasons (no notification for user-opted-out)
  assert.equal(recorder.notificationsCreated.length, 3);
  assert.equal(recorder.notificationsCreated[0].userId, "user-eligible");
  assert.equal(recorder.notificationsCreated[0].title, "Auto-Withdraw Profit Requested");
  assert.equal(recorder.notificationsCreated[1].userId, "user-unverified");
  assert.equal(recorder.notificationsCreated[1].title, "Auto-Withdraw Profit Skipped");
  assert.equal(recorder.notificationsCreated[2].userId, "user-nobank");
  assert.equal(recorder.notificationsCreated[2].title, "Auto-Withdraw Profit Skipped");
});

test("distributeProfit passes extended interactive transaction timeout for bulk cycles", async () => {
  const investments = Array.from({ length: 60 }, (_, idx) => ({
    id: `inv-${idx}`,
    userId: `user-${idx}`,
    amountInvestedKobo: 100_000n,
    sharesAllocated: 1n,
  }));

  const cycle: MockCycleData = {
    id: "cycle-bulk",
    cycleName: "Cycle Bulk",
    status: CycleStatus.CLOSING,
    profitDistributionStatus: DistributionStatus.PENDING,
    totalProfitRealizedKobo: 600_000n,
    investments,
    businessVentures: [],
  };

  let capturedTxOptions: { maxWait?: number; timeout?: number } | undefined;
  const { tx, recorder } = buildMockTx({ cycle });
  mockPrisma.$transaction = async <T>(
    fn: (txArg: unknown) => Promise<T>,
    options?: { maxWait?: number; timeout?: number }
  ) => {
    capturedTxOptions = options;
    return fn(tx);
  };

  await CycleService.distributeProfit("cycle-bulk", "admin-1", {
    investorProfitPercentage: 100,
  });

  assert.deepEqual(capturedTxOptions, { maxWait: 10_000, timeout: 60_000 });
  assert.equal(recorder.distributionItemsCreated.length, 60);
  assert.equal(recorder.transactionsCreated.length, 60);
  assert.equal(recorder.walletCredits.length, 60);
});
