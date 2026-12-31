import crypto from 'node:crypto';
import {prisma} from "../../config/prisma";
import redisService from "../../services/redis.service";
import { hashSecret, verifySecret } from "../../utils/hash";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt";
import { BadRequestError, UnauthorizedError, ForbiddenError } from "../../utils/errors";
import { TTL } from "../../services/redis.service";
import { saveOTP, verifyOTP } from "./otp.service";
import { sendOTPEmail } from "../../config/mailer";
import { OtpPurpose } from "./auth.validation";
import { logger } from "../../config/logger";

// -------------------------
// Types
// -------------------------
export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  role?: "MEMBER" | "COMMITTEE";
  isEmailVerified?: boolean;
  termsAccepted?: boolean;
}

interface LoginInput {
  email: string;
  password: string;
  deviceId?: string;
  ip?: string;
  userAgent?: string;
}

// -------------------------
// Private Helpers
// -------------------------

// Constant-time delay to prevent timing attacks on login
async function timingDelay() {
  await new Promise((resolve) => setTimeout(resolve, 500));
}

async function issueTokenPair(
  userId: string,
  email: string,
  role: string,
  meta?: { deviceId?: string | null; ip?: string | null; userAgent?: string | null }
) {
  const jti = crypto.randomUUID();
  const accessToken = signAccessToken({ userId, email, role, jti });
  const refreshToken = signRefreshToken({ userId, email, role, jti });

  await redisService.storeRefreshToken(userId, jti, refreshToken, {
    deviceId: meta?.deviceId ?? undefined,
    ip: meta?.ip ?? undefined,
    userAgent: meta?.userAgent ?? undefined,
  });

  return { accessToken, refreshToken };
}

import { VerificationTokenType } from '@prisma/client';

async function generateAndSendOtp(userId: string, email: string, purpose: OtpPurpose) {
  const otp = await saveOTP(userId, purpose);
  logger.info(`[Auth OTP] Generated OTP for ${email} (purpose: ${purpose})`);

  try {
    const tokenType = purpose === "PASSWORD_RESET" 
      ? VerificationTokenType.PASSWORD_RESET 
      : VerificationTokenType.EMAIL_VERIFY;

    await prisma.verificationToken.create({
      data: {
        identifier: email.trim().toLowerCase(),
        token: otp,
        type: tokenType,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });
  } catch (error) {
    logger.warn(`[Auth VerificationToken] Could not persist verification token to DB:`, error);
  }

  try {
    await sendOTPEmail(email, otp, purpose);
  } catch (error) {
    logger.error(`[Auth OTP] Failed to send email to ${email}:`, error);
    throw error;
  }
}

// -------------------------
// Register (Admin-only)
// -------------------------
export async function register(input: RegisterInput) {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const email = input.email.trim().toLowerCase();
  const phoneNumber = input.phoneNumber.trim();
  const requestedRole = input.role ?? "MEMBER";

  if (requestedRole !== "MEMBER" && requestedRole !== "COMMITTEE") {
    throw new ForbiddenError("Only MEMBER or COMMITTEE accounts can be registered");
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { phoneNumber },
      ],
    },
    select: { id: true, email: true, phoneNumber: true },
  });

  if (existing) {
    throw new BadRequestError(
      existing.email.toLowerCase() === email
        ? "Email already in use"
        : "Phone number already in use"
    );
  }

  const hashedPassword = await hashSecret(input.password);
  const isEmailVerified = Boolean(input.isEmailVerified);

  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      email,
      password: hashedPassword,
      phoneNumber,
      role: requestedRole,
      isEmailVerified,
      emailVerifiedAt: isEmailVerified ? new Date() : undefined,
      termsAcceptedAt: input.termsAccepted ? new Date() : undefined,
      wallet: {
        create: {},
      },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phoneNumber: true,
      role: true,
      status: true,
      isEmailVerified: true,
      createdAt: true,
    },
  });

  let otpSent = false;
  if (!isEmailVerified) {
    // Send OTP — wrapped so email failure doesn't break user creation
    try {
      await generateAndSendOtp(user.id, user.email, "EMAIL_VERIFICATION");
      otpSent = true;
    } catch {
      // Logged in generateAndSendOtp
    }
  }

  return {
    message: isEmailVerified
      ? "User registered and marked as email-verified."
      : otpSent
        ? "User registered successfully. Verification OTP sent to their email."
        : "User registered successfully. Verification OTP could not be sent right now; the user can request a new code on sign-in.",
    userId: user.id,
    otpSent,
    user,
  };
}

// -------------------------
// Login
// -------------------------
export async function login(input: LoginInput) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
  });

  if (!user) {
    await timingDelay();
    throw new UnauthorizedError("Invalid credentials");
  }

  const valid = await verifySecret(user.password, input.password);
  if (!valid) {
    await timingDelay();
    throw new UnauthorizedError("Invalid credentials");
  }

  // Unverified — resend OTP and tell frontend to show verify screen
  if (!user.isEmailVerified) {
    try {
      await generateAndSendOtp(user.id, user.email, "EMAIL_VERIFICATION");
    } catch {
      // Log in production
    }
    return {
      message: "Account not verified. OTP sent to your email.",
      needVerification: true,
      userId: user.id,
    };
  }

  const tokens = await issueTokenPair(user.id, user.email, user.role, {
    deviceId: input.deviceId,
    ip: input.ip,
    userAgent: input.userAgent,
  });

  return {
    message: "Login successful",
    user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role },
    ...tokens,
  };
}

// -------------------------
// Verify OTP
// Handles both EMAIL_VERIFICATION and can be extended for PASSWORD_RESET
// No token required — userId comes from the response of register/login
// -------------------------
export async function verifyOtp(userId: string, otp: string, purpose: OtpPurpose = "EMAIL_VERIFICATION") {
  const isValid = await verifyOTP(userId, otp, purpose);
  if (!isValid) throw new ForbiddenError("Invalid or expired OTP");

  if (purpose === "EMAIL_VERIFICATION") {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { isEmailVerified: true, emailVerifiedAt: new Date() },
      select: { id: true, firstName: true, lastName: true, email: true, role: true },
    });

    await prisma.verificationToken.updateMany({
      where: {
        identifier: user.email.trim().toLowerCase(),
        token: otp,
        type: VerificationTokenType.EMAIL_VERIFY,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    // Issue tokens immediately — user is verified, log them in right away
    const tokens = await issueTokenPair(user.id, user.email, user.role);

    return {
      message: "Account verified successfully",
      user,
      ...tokens,
    };
  }

  // For PASSWORD_RESET purpose — just confirm OTP is valid, password update is separate
  return { message: "OTP verified" };
}

// -------------------------
// Resend OTP
// Public — takes email, no token required
// -------------------------
export async function resendOtp(email: string, purpose: OtpPurpose = "EMAIL_VERIFICATION") {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
    select: { id: true, email: true, isEmailVerified: true },
  });

  // Always return same message — prevents user enumeration
  if (!user || (purpose === "EMAIL_VERIFICATION" && user.isEmailVerified)) {
    return { message: "If this email exists, an OTP has been sent." };
  }

  await generateAndSendOtp(user.id, user.email, purpose);

  return { message: "If this email exists, an OTP has been sent." };
}

// -------------------------
// Forgot Password
// -------------------------
export async function forgotPassword(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
    select: { id: true, email: true },
  });

  // Always succeed — prevents email enumeration
  if (user) {
    await generateAndSendOtp(user.id, user.email, "PASSWORD_RESET");
  } else {
    logger.warn(`[Forgot Password] Requested for non-existent email: ${normalizedEmail}`);
  }

  return { message: "If this email exists, a password reset OTP has been sent." };
}

// -------------------------
// Reset Password
// -------------------------
export async function resetPassword(
  identifierOrInput:
    | string
    | { email?: string; userId?: string; otp: string; newPassword: string },
  otpParam?: string,
  newPasswordParam?: string
) {
  let email: string | undefined;
  let userId: string | undefined;
  let otp: string;
  let newPassword: string;

  if (typeof identifierOrInput === "object") {
    email = identifierOrInput.email;
    userId = identifierOrInput.userId;
    otp = identifierOrInput.otp;
    newPassword = identifierOrInput.newPassword;
  } else {
    if (identifierOrInput.includes("@")) {
      email = identifierOrInput;
    } else {
      userId = identifierOrInput;
    }
    otp = otpParam!;
    newPassword = newPasswordParam!;
  }

  let user = null;
  if (email) {
    const normalizedEmail = email.trim().toLowerCase();
    user = await prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: "insensitive",
        },
      },
      select: { id: true, email: true },
    });
  } else if (userId) {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
  }

  if (!user) {
    await timingDelay();
    throw new BadRequestError("Invalid or expired OTP");
  }

  const isValid = await verifyOTP(user.id, otp, "PASSWORD_RESET");
  if (!isValid) throw new BadRequestError("Invalid or expired OTP");

  const hashedPassword = await hashSecret(newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashedPassword },
  });

  await prisma.verificationToken.updateMany({
    where: {
      identifier: user.email.trim().toLowerCase(),
      token: otp,
      type: VerificationTokenType.PASSWORD_RESET,
      usedAt: null,
    },
    data: { usedAt: new Date() },
  });

  // Revoke all active sessions — password changed, force re-login everywhere
  await redisService.revokeAllUserTokens(user.id);

  return { message: "Password reset successful. Please log in again." };
}
// -------------------------
// Refresh Token Rotation
// -------------------------
export async function refreshTokens(rawRefreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  const { userId, role, jti } = payload;
  if (!jti) throw new UnauthorizedError("Malformed token");

  const session = await redisService.verifyRefreshTokenAndGetSession(userId, jti, rawRefreshToken);
  if (!session) throw new UnauthorizedError("Session not found or token revoked");

  // 1. FETCH THE USER FROM YOUR DATABASE
  // (Replace `prisma.user` with your actual database model/query)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      isEmailVerified: true,
      // Add any other fields your frontend Redux state needs (avatar, etc.)
    }
  });

  if (!user) {
    throw new UnauthorizedError("User no longer exists");
  }

  await redisService.revokeRefreshToken(userId, jti);

  const tokens = await issueTokenPair(
    userId,
    user.email,
    user.role,
    {
      deviceId: session.deviceId,
      ip: session.ip,
      userAgent: session.userAgent,
    }
  );

  // 2. RETURN THE USER ALONGSIDE THE TOKENS
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user: user, 
  };
}
// -------------------------
// Logout
// -------------------------
export async function logout(userId: string, jti: string, accessTokenJti?: string) {
  await redisService.revokeRefreshToken(userId, jti);
  if (accessTokenJti) {
    await redisService.blacklistTokenJti(accessTokenJti, TTL.REFRESH_TOKEN);
  }
}

export async function logoutAll(userId: string) {
  await redisService.revokeAllUserTokens(userId);
}