import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Module from "node:module";
import {
  AccountStatus,
  KycStatus,
  ManualDepositStatus,
  TransactionStatus,
} from "@prisma/client";

const tmpUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "sk-receipts-test-"));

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
  UPLOAD_DIR: tmpUploadDir,
  VAPID_PUBLIC_KEY: "",
  VAPID_PRIVATE_KEY: "",
};

for (const [key, val] of Object.entries(envDefaults)) {
  if (!process.env[key]) {
    process.env[key] = val;
  }
}

const originalLoad = (
  Module as unknown as { _load: (...args: unknown[]) => unknown }
)._load;

let sentEmails: Array<{ to: string; subject: string }> = [];
let createdNotifications: Array<{ userId: string; title: string; message: string }> = [];
let pushCalls: Array<{ userId: string; title: string; body: string }> = [];

const mockPrisma: Record<string, unknown> = {
  $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
    throw new Error("mockPrisma.$transaction not configured");
  },
  manualDepositRequest: {
    findUnique: async () => null,
  },
  notification: {
    create: async (args: { data: { userId: string; title: string; message: string } }) => {
      createdNotifications.push(args.data);
      return args.data;
    },
    createMany: async () => ({ count: 0 }),
  },
  user: {
    findMany: async () => [],
  },
};

(
  Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  }
)._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request.endsWith("/config/prisma") || request === "../../config/prisma") {
    return { prisma: mockPrisma };
  }
  if (request.endsWith("/config/redis") || request === "../../config/redis") {
    return {
      default: { ping: async () => "PONG", disconnect: () => {} },
      bullmqRedis: { disconnect: () => {} },
    };
  }
  if (request.endsWith("/config/mailer") || request === "../../config/mailer") {
    return {
      transporter: {
        sendMail: async (args: { to: string; subject: string }) => {
          sentEmails.push({ to: args.to, subject: args.subject });
          return {};
        },
      },
    };
  }
  if (
    request.endsWith("/services/push.service") ||
    request === "../../services/push.service"
  ) {
    const mockPushService = {
      sendToUser: async (
        userId: string,
        payload: { title: string; body: string }
      ) => {
        pushCalls.push({ userId, title: payload.title, body: payload.body });
      },
      sendToAdmins: async () => {},
      isEnabled: () => true,
      getPublicKey: () => "test-vapid-key",
    };
    return {
      __esModule: true,
      default: mockPushService,
      PushService: mockPushService,
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const WalletService = require("../src/modules/wallet/wallet.service")
  .default as typeof import("../src/modules/wallet/wallet.service").default;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  submitManualDepositSchema,
  resolveManualDepositSchema,
} = require("../src/modules/wallet/wallet.validation") as typeof import("../src/modules/wallet/wallet.validation");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  detectMagicMimeType,
  resolveStoredReceiptPath,
} = require("../src/config/receiptUpload") as typeof import("../src/config/receiptUpload");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { generateTransactionRef } = require("../src/utils/transactionRef") as typeof import("../src/utils/transactionRef");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  BadRequestError,
  ConflictError,
  ForbiddenError,
} = require("../src/utils/errors") as typeof import("../src/utils/errors");

beforeEach(() => {
  sentEmails = [];
  createdNotifications = [];
  pushCalls = [];
});

after(() => {
  (
    Module as unknown as { _load: (...args: unknown[]) => unknown }
  )._load = originalLoad;
  fs.rmSync(tmpUploadDir, { recursive: true, force: true });
});

function writeTempReceiptFile(
  fileName: string,
  bytes: Buffer,
  mimetype: string,
  originalname: string
): Express.Multer.File {
  const targetPath = path.join(tmpUploadDir, fileName);
  fs.writeFileSync(targetPath, bytes);
  return {
    fieldname: "receipt",
    originalname,
    encoding: "7bit",
    mimetype,
    destination: tmpUploadDir,
    filename: fileName,
    path: targetPath,
    size: bytes.length,
    buffer: bytes,
    stream: fs.createReadStream(targetPath),
  };
}

test("validation: rejects deposits below ₦10,000 and rejections without a reason", () => {
  const lowAmount = submitManualDepositSchema.safeParse({ amountNaira: 9999 });
  assert.equal(lowAmount.success, false);

  const validAmount = submitManualDepositSchema.safeParse({
    amountNaira: 25000,
    senderName: "Ahmadu Bello",
  });
  assert.equal(validAmount.success, true);

  const emptyReject = resolveManualDepositSchema.safeParse({
    status: "REJECTED",
    rejectionReason: "  ",
  });
  assert.equal(emptyReject.success, false);

  const validReject = resolveManualDepositSchema.safeParse({
    status: "REJECTED",
    rejectionReason: "Receipt amount does not match bank alert.",
  });
  assert.equal(validReject.success, true);
});

test("security: magic-byte detection accepts valid image/PDF signatures and rejects spoofed files", () => {
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const jpgHeader = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  ]);
  const pdfHeader = Buffer.from("%PDF-1.7\n%fake-pdf-content");
  const htmlSpoof = Buffer.from("<script>alert('xss')</script>");

  assert.equal(detectMagicMimeType(pngHeader), "image/png");
  assert.equal(detectMagicMimeType(jpgHeader), "image/jpeg");
  assert.equal(detectMagicMimeType(pdfHeader), "application/pdf");
  assert.equal(detectMagicMimeType(htmlSpoof), null);

  assert.throws(
    () => resolveStoredReceiptPath("../etc/passwd"),
    BadRequestError
  );
  assert.throws(
    () => resolveStoredReceiptPath("nested/file.png"),
    BadRequestError
  );
});

test("submitManualDeposit: rejects unverified KYC and removes uploaded file from disk", async () => {
  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const file = writeTempReceiptFile(
    "test-unverified.png",
    pngBytes,
    "image/png",
    "receipt.png"
  );

  mockPrisma.$transaction = async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      user: {
        findUnique: async () => ({
          id: "user-1",
          firstName: "Amina",
          lastName: "Yusuf",
          status: AccountStatus.ACTIVE,
        }),
      },
      kycProfile: {
        findFirst: async () => null,
      },
    });

  await assert.rejects(
    () =>
      WalletService.submitManualDeposit(
        "user-1",
        { amountNaira: 15000 },
        file
      ),
    ForbiddenError
  );

  assert.equal(fs.existsSync(file.path), false);
});

test("resolveManualDeposit: approves pending deposit atomically, credits wallet, and triggers 3 notification channels", async () => {
  let updatedWalletIncrement: bigint | null = null;
  let updatedTxStatus: TransactionStatus | null = null;

  mockPrisma.$transaction = async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      manualDepositRequest: {
        findUnique: async () => ({
          id: "dep-1",
          userId: "user-1",
          amountKobo: 5_000_000n,
          bankName: "Lotus Bank",
          accountNumber: "1011031441",
          status: ManualDepositStatus.PENDING,
          transactionId: "tx-1",
          user: {
            id: "user-1",
            firstName: "Musa",
            lastName: "Ibrahim",
            email: "musa@example.com",
          },
        }),
        updateMany: async () => ({ count: 1 }),
      },
      transaction: {
        update: async (args: { data: { transactionStatus: TransactionStatus } }) => {
          updatedTxStatus = args.data.transactionStatus;
          return {};
        },
      },
      wallet: {
        upsert: async (args: {
          update: { balanceKobo: { increment: bigint } };
        }) => {
          updatedWalletIncrement = args.update.balanceKobo.increment;
          return {};
        },
      },
    });

  const res = await WalletService.resolveManualDeposit(
    "dep-1",
    "admin-1",
    "APPROVED"
  );

  assert.deepEqual(res, {
    depositId: "dep-1",
    transactionRef: null,
    status: "APPROVED",
  });
  assert.equal(updatedWalletIncrement, 5_000_000n);
  assert.equal(updatedTxStatus, TransactionStatus.COMPLETED);

  // Allow fire-and-forget notification tasks (including React Email render) to settle
  for (let i = 0; i < 20 && (sentEmails.length === 0 || pushCalls.length === 0); i++) {
    await new Promise((r) => setTimeout(r, 20));
  }

  assert.equal(createdNotifications.length, 1);
  assert.equal(createdNotifications[0].userId, "user-1");
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, "musa@example.com");
  assert.equal(pushCalls.length, 1);
  assert.equal(pushCalls[0].userId, "user-1");
});

test("resolveManualDeposit: rejects with reason, marks transaction FAILED, and guards against double-review", async () => {
  let failedNarration = "";

  mockPrisma.$transaction = async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      manualDepositRequest: {
        findUnique: async () => ({
          id: "dep-2",
          userId: "user-2",
          amountKobo: 2_000_000n,
          bankName: "Lotus Bank",
          accountNumber: "1011031441",
          status: ManualDepositStatus.PENDING,
          transactionId: "tx-2",
          user: {
            id: "user-2",
            firstName: "Zainab",
            lastName: "Ali",
            email: "zainab@example.com",
          },
        }),
        updateMany: async () => ({ count: 1 }),
      },
      transaction: {
        update: async (args: { data: { narration: string } }) => {
          failedNarration = args.data.narration;
          return {};
        },
      },
    });

  const res = await WalletService.resolveManualDeposit(
    "dep-2",
    "admin-1",
    "REJECTED",
    "Blurry receipt, amount unreadable"
  );

  assert.deepEqual(res, {
    depositId: "dep-2",
    transactionRef: null,
    status: "REJECTED",
  });
  assert.match(failedNarration, /Blurry receipt/);

  for (let i = 0; i < 20 && (sentEmails.length === 0 || pushCalls.length === 0); i++) {
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.equal(createdNotifications.length, 1);
  assert.match(createdNotifications[0].message, /Blurry receipt/);
  assert.equal(sentEmails.length, 1);
  assert.equal(pushCalls.length, 1);
  assert.match(pushCalls[0].body, /Blurry receipt/);

  // Simulate concurrent duplicate review
  mockPrisma.$transaction = async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      manualDepositRequest: {
        findUnique: async () => ({
          id: "dep-2",
          userId: "user-2",
          amountKobo: 2_000_000n,
          bankName: "Lotus Bank",
          accountNumber: "1011031441",
          status: ManualDepositStatus.REJECTED,
          transactionId: "tx-2",
          user: {
            id: "user-2",
            firstName: "Zainab",
            lastName: "Ali",
            email: "zainab@example.com",
          },
        }),
        updateMany: async () => ({ count: 0 }),
      },
    });

  await assert.rejects(
    () => WalletService.resolveManualDeposit("dep-2", "admin-2", "APPROVED"),
    ConflictError
  );
});

test("getDepositReceiptForAccess: allows owner and ADMIN, forbids other members", async () => {
  const fileName = "owned-receipt.png";
  fs.writeFileSync(path.join(tmpUploadDir, fileName), Buffer.from("png"));

  (
    mockPrisma.manualDepositRequest as { findUnique: () => Promise<unknown> }
  ).findUnique = async () => ({
    id: "dep-3",
    userId: "owner-1",
    receiptFileName: fileName,
    receiptMimeType: "image/png",
    receiptOriginalName: "slip.png",
  });

  const ownerResult = await WalletService.getDepositReceiptForAccess(
    "dep-3",
    "owner-1",
    "MEMBER"
  );
  assert.equal(ownerResult.mimeType, "image/png");

  const adminResult = await WalletService.getDepositReceiptForAccess(
    "dep-3",
    "admin-99",
    "ADMIN"
  );
  assert.equal(adminResult.mimeType, "image/png");

  await assert.rejects(
    () =>
      WalletService.getDepositReceiptForAccess(
        "dep-3",
        "other-member",
        "MEMBER"
      ),
    ForbiddenError
  );
});

test("generateTransactionRef: produces unique SAHBA-YYMMDD-XXXXXXXX references", () => {
  const refA = generateTransactionRef(new Date("2026-12-28T10:00:00Z"));
  const refB = generateTransactionRef(new Date("2026-12-28T10:00:00Z"));
  assert.match(refA, /^SAHBA-261228-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
  assert.match(refB, /^SAHBA-261228-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
  assert.notEqual(refA, refB);
});
