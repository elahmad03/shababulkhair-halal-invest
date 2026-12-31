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

let existingUserResult: Record<string, unknown> | null = null;
let capturedCreateArgs: Record<string, unknown> | null = null;
let otpSendCount = 0;

const originalLoad = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
const mockPrisma: Record<string, unknown> = {
  user: {
    findFirst: async () => existingUserResult,
    create: async (args: { data: Record<string, unknown> }) => {
      capturedCreateArgs = args;
      return {
        id: "user-new-1",
        firstName: args.data.firstName,
        lastName: args.data.lastName,
        email: args.data.email,
        phoneNumber: args.data.phoneNumber,
        role: args.data.role,
        status: "ACTIVE",
        isEmailVerified: args.data.isEmailVerified,
        createdAt: new Date("2026-12-31T00:00:00Z"),
      };
    },
  },
  verificationToken: {
    create: async () => ({ id: "vt-1" }),
  },
};

const mockRedisService = {
  isTokenJtiBlacklisted: async () => false,
  storeOTP: async () => undefined,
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
    return { __esModule: true, default: mockRedisService, TTL: { OTP: 900, OTP_BLOCK: 900, REFRESH_TOKEN: 604800 } };
  }
  if (request.endsWith("/config/mailer") || request === "../../config/mailer") {
    return {
      sendOTPEmail: async () => {
        otpSendCount += 1;
      },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const authRoutes = require("../src/modules/auth/auth.routes").default as express.Router;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const userRoutes = require("../src/modules/user/user.routes").default as express.Router;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { signAccessToken } = require("../src/utils/jwt") as typeof import("../src/utils/jwt");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { registerSchema } = require("../src/modules/auth/auth.validation") as typeof import("../src/modules/auth/auth.validation");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createUserSchema } = require("../src/modules/user/user.validators") as typeof import("../src/modules/user/user.validators");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const UserService = require("../src/modules/user/user.service").default as typeof import("../src/modules/user/user.service").default;

after(() => {
  (Module as unknown as { _load: (...args: unknown[]) => unknown })._load = originalLoad;
});

beforeEach(() => {
  existingUserResult = null;
  capturedCreateArgs = null;
  otpSendCount = 0;
});

async function makeRequest(
  app: express.Express,
  path: string,
  body: Record<string, unknown>,
  token?: string
): Promise<{ status: number; json: Record<string, unknown> }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Unexpected server address");
    }
    const res = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("POST /auth/sign-up and POST /users/admin/users reject unauthenticated and non-admin callers", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/users", userRoutes);

  const validPayload = {
    firstName: "Amina",
    lastName: "Yusuf",
    email: "amina@example.com",
    password: "Password123",
    phoneNumber: "+2348012345678",
  };

  const memberToken = signAccessToken({
    userId: "member-1",
    email: "member@example.com",
    role: "MEMBER",
    jti: "jti-member",
  });
  const committeeToken = signAccessToken({
    userId: "committee-1",
    email: "committee@example.com",
    role: "COMMITTEE",
    jti: "jti-committee",
  });
  const adminToken = signAccessToken({
    userId: "admin-1",
    email: "admin@example.com",
    role: "ADMIN",
    jti: "jti-admin",
  });

  // Unauthenticated -> 401
  assert.equal((await makeRequest(app, "/api/v1/auth/sign-up", validPayload)).status, 401);
  assert.equal((await makeRequest(app, "/api/v1/users/admin/users", validPayload)).status, 401);

  // MEMBER -> 403
  assert.equal((await makeRequest(app, "/api/v1/auth/sign-up", validPayload, memberToken)).status, 403);
  assert.equal((await makeRequest(app, "/api/v1/users/admin/users", validPayload, memberToken)).status, 403);

  // COMMITTEE -> 403
  assert.equal((await makeRequest(app, "/api/v1/auth/sign-up", validPayload, committeeToken)).status, 403);
  assert.equal((await makeRequest(app, "/api/v1/users/admin/users", validPayload, committeeToken)).status, 403);

  // ADMIN -> 201
  const adminRes = await makeRequest(app, "/api/v1/users/admin/users", validPayload, adminToken);
  assert.equal(adminRes.status, 201);
  assert.equal(adminRes.json.success, true);

  const authAdminRes = await makeRequest(app, "/api/v1/auth/sign-up", validPayload, adminToken);
  assert.equal(authAdminRes.status, 201);
  assert.equal(authAdminRes.json.success, true);
});

test("registerSchema and createUserSchema reject ADMIN role escalation and normalize email", () => {
  const adminRoleAttempt = createUserSchema.safeParse({
    firstName: "Ibrahim",
    lastName: "Musa",
    email: "  IBRAHIM@Example.COM ",
    password: "Password123",
    phoneNumber: "+2348011112222",
    role: "ADMIN",
  });
  assert.equal(adminRoleAttempt.success, false);

  const authAdminAttempt = registerSchema.safeParse({
    firstName: "Ibrahim",
    lastName: "Musa",
    email: "IBRAHIM@Example.COM",
    password: "Password123",
    phoneNumber: "+2348011112222",
    role: "ADMIN",
  });
  assert.equal(authAdminAttempt.success, false);

  const valid = createUserSchema.parse({
    firstName: "Ibrahim",
    lastName: "Musa",
    email: "  IBRAHIM@Example.COM ",
    password: "Password123",
    phoneNumber: " +2348011112222 ",
    role: "COMMITTEE",
  });
  assert.equal(valid.email, "ibrahim@example.com");
  assert.equal(valid.phoneNumber, "+2348011112222");
  assert.equal(valid.role, "COMMITTEE");
});

test("UserService.createUser normalizes email, creates wallet, handles email verification flag, and blocks duplicates", async () => {
  // Unverified user -> sends OTP
  const unverified = await UserService.createUser({
    firstName: "Zainab",
    lastName: "Ali",
    email: "Zainab@Example.COM",
    password: "Password123",
    phoneNumber: "+2348099998888",
    role: "MEMBER",
    isEmailVerified: false,
  });

  assert.equal(unverified.otpSent, true);
  assert.equal(otpSendCount, 1);
  const createData = (capturedCreateArgs as { data: Record<string, unknown> }).data;
  assert.equal(createData.email, "zainab@example.com");
  assert.equal(createData.isEmailVerified, false);
  assert.deepEqual(createData.wallet, { create: {} });

  // Verified user -> skips OTP and sets emailVerifiedAt
  otpSendCount = 0;
  const verified = await UserService.createUser({
    firstName: "Zainab",
    lastName: "Ali",
    email: "verified@example.com",
    password: "Password123",
    phoneNumber: "+2348099997777",
    role: "COMMITTEE",
    isEmailVerified: true,
  });

  assert.equal(verified.otpSent, false);
  assert.equal(otpSendCount, 0);
  const verifiedData = (capturedCreateArgs as { data: Record<string, unknown> }).data;
  assert.equal(verifiedData.isEmailVerified, true);
  assert.ok(verifiedData.emailVerifiedAt instanceof Date);

  // Duplicate email -> BadRequestError
  existingUserResult = { id: "existing-1", email: "zainab@example.com", phoneNumber: "+2348099998888" };
  await assert.rejects(
    () =>
      UserService.createUser({
        firstName: "Zainab",
        lastName: "Ali",
        email: "zainab@example.com",
        password: "Password123",
        phoneNumber: "+2348000000000",
      }),
    /Email already in use/
  );
});
