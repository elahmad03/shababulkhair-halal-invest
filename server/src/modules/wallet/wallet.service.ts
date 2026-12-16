import { 
  TransactionStatus, 
  TransactionType, 
  DisbursementType,
  DisbursementStatus,
  CycleStatus,
  KycStatus
} from "@prisma/client";
import crypto from "crypto";
import { prisma } from "../../config/prisma";
import { env } from "../../config";
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors";
import type { WithdrawInput } from "./wallet.validation";

const PAYSTACK_SECRET_KEY = env.PAYSTACK_SECRET_KEY || "";
const PAYSTACK_BASE_URL = "https://api.paystack.co";

// ==========================================
// PAYSTACK API HELPERS
// ==========================================

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

async function paystackInitialize(
  email: string,
  amountKobo: bigint,
  reference: string,
  callbackUrl: string
): Promise<PaystackInitializeResponse["data"]> {
  const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      amount: amountKobo.toString(),
      reference,
      currency: "NGN",
      callback_url: callbackUrl,
      channels: ["card", "bank", "bank_transfer"],
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new AppError(`Paystack initialize failed [${res.status}]: ${errorBody}`, 502);
  }

  const json = (await res.json()) as PaystackInitializeResponse;

  if (!json.status) {
    throw new AppError(`Paystack error: ${json.message}`, 502);
  }

  return json.data;
}

// ==========================================
// WALLET SERVICE
// ==========================================

export default class WalletService {
  // ==========================================
  // WALLET RETRIEVAL
  // ==========================================

  private static async getLockedBreakdown(userId: string) {
    const [cycleAgg, withdrawalAgg] = await Promise.all([
      prisma.shareholderInvestment.aggregate({
        where: {
          userId,
          cycle: {
            status: { not: CycleStatus.COMPLETED },
          },
        },
        _sum: { amountInvestedKobo: true },
      }),
      prisma.disbursementRequest.aggregate({
        where: {
          userId,
          status: DisbursementStatus.PENDING,
        },
        _sum: { amountKobo: true },
      }),
    ]);

    return {
      activeCycleLockedKobo: (cycleAgg._sum.amountInvestedKobo ?? 0n).toString(),
      pendingWithdrawalKobo: (withdrawalAgg._sum.amountKobo ?? 0n).toString(),
    };
  }

  static async getWallet(userId: string) {
    const [wallet, breakdown] = await Promise.all([
      prisma.wallet.upsert({
        where: { userId },
        create: { userId, balanceKobo: 0n, lockedBalanceKobo: 0n },
        update: {},
      }),
      this.getLockedBreakdown(userId),
    ]);

    return {
      balanceKobo: wallet.balanceKobo.toString(),
      lockedBalanceKobo: wallet.lockedBalanceKobo.toString(),
      totalKobo: (wallet.balanceKobo + wallet.lockedBalanceKobo).toString(),
      ...breakdown,
    };
  }

  // ==========================================
  // DASHBOARD SUMMARY
  // ==========================================

  static async getWalletSummary(userId: string) {
    const [wallet, breakdown, recentTransactions] = await Promise.all([
      prisma.wallet.upsert({
        where: { userId },
        create: { userId, balanceKobo: 0n, lockedBalanceKobo: 0n },
        update: {},
      }),
      this.getLockedBreakdown(userId),
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          transactionType: true,
          amountKobo: true,
          transactionStatus: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      balanceKobo: wallet.balanceKobo.toString(),
      lockedBalanceKobo: wallet.lockedBalanceKobo.toString(),
      ...breakdown,
      recentTransactions: recentTransactions.map((tx) => ({
        ...tx,
        amountKobo: tx.amountKobo.toString(),
      })),
    };
  }

  // ==========================================
  // DEPOSIT WORKFLOW
  // ==========================================

  static async initializeDeposit(userId: string, amountNaira: number, userEmail: string) {
    const verifiedKyc = await prisma.kycProfile.findFirst({
      where: { userId, isActive: true, kycStatus: KycStatus.VERIFIED },
      select: { id: true },
    });
    if (!verifiedKyc) {
      throw new ForbiddenError("KYC verification is required before funding your wallet.");
    }

    const amountKobo = BigInt(Math.round(amountNaira * 100));
    const transactionRef = crypto.randomUUID();

    const transaction = await prisma.transaction.create({
      data: {
        userId,
        transactionRef,
        transactionType: TransactionType.DEPOSIT,
        amountKobo,
        transactionStatus: TransactionStatus.PENDING,
        narration: "Wallet Deposit Initialization",
      },
    });
    
    const callbackUrl = `${env.ORIGIN_URL}/payment/callback`;

    const paystackData = await paystackInitialize(userEmail, amountKobo, transactionRef, callbackUrl);

    return {
      transactionRef: transaction.transactionRef,
      amountKobo: transaction.amountKobo.toString(),
      authorizationUrl: paystackData.authorization_url,
      accessCode: paystackData.access_code,
    };
  }

  static async processPaymentWebhook(signature: string, rawBody: Buffer) {
    if (!signature) {
      throw new BadRequestError("Missing webhook signature");
    }

    const hash = crypto
      .createHmac("sha512", PAYSTACK_SECRET_KEY)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const hashBuf = Buffer.from(hash, "utf8");
    if (sigBuf.length !== hashBuf.length || !crypto.timingSafeEqual(sigBuf, hashBuf)) {
      throw new BadRequestError("Invalid webhook signature");
    }

    const payload = JSON.parse(rawBody.toString("utf8"));

    if (payload.event !== "charge.success") return;

    const { reference, status, amount: reportedAmountKobo } = payload.data as {
      reference: string;
      status: string;
      amount: number;
    };

    if (status !== "success") return;

    await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.findUnique({
        where: { transactionRef: reference },
      });

      if (!transaction || transaction.transactionStatus !== TransactionStatus.PENDING) {
        return;
      }

      if (
        typeof reportedAmountKobo !== "number" ||
        !Number.isInteger(reportedAmountKobo) ||
        BigInt(reportedAmountKobo) !== transaction.amountKobo
      ) {
        console.error(
          `Paystack webhook amount mismatch for ref=${reference}: ` +
            `expected=${transaction.amountKobo.toString()} reported=${reportedAmountKobo}`
        );
        await tx.transaction.updateMany({
          where: {
            transactionRef: reference,
            transactionStatus: TransactionStatus.PENDING,
          },
          data: {
            transactionStatus: TransactionStatus.FAILED,
            narration: `Deposit failed: amount mismatch (expected ${transaction.amountKobo.toString()} kobo, got ${reportedAmountKobo})`,
          },
        });
        return;
      }

      const claimed = await tx.transaction.updateMany({
        where: {
          transactionRef: reference,
          transactionStatus: TransactionStatus.PENDING,
        },
        data: { transactionStatus: TransactionStatus.COMPLETED },
      });

      if (claimed.count === 0) {
        return;
      }

      await tx.wallet.upsert({
        where: { userId: transaction.userId },
        create: {
          userId: transaction.userId,
          balanceKobo: transaction.amountKobo,
          lockedBalanceKobo: 0n,
        },
        update: {
          balanceKobo: { increment: transaction.amountKobo },
        },
      });
    });
  }

  // ==========================================
  // WITHDRAWAL WORKFLOW
  // ==========================================

  static async requestWithdrawal(
    userId: string,
    data: WithdrawInput
  ) {
    const amountKobo = BigInt(data.amountKobo);

    return await prisma.$transaction(async (tx) => {
      const verifiedKyc = await tx.kycProfile.findFirst({
        where: { userId, isActive: true, kycStatus: KycStatus.VERIFIED },
        select: { id: true },
      });

      if (!verifiedKyc) {
        throw new ForbiddenError("KYC verification is required before requesting a withdrawal.");
      }

      const wallet = await tx.wallet.findUnique({ where: { userId } });

      if (!wallet || wallet.balanceKobo === 0n) {
        throw new BadRequestError("Nothing to withdraw");
      }

      if (wallet.balanceKobo < amountKobo) {
        throw new BadRequestError("Insufficient funds");
      }

      if (wallet.balanceKobo - amountKobo < 0n) {
        throw new BadRequestError("Wallet balance cannot go negative");
      }

      let resolvedBankAccountId: string;

      if (data.bankAccountId) {
        const existingBank = await tx.bankAccount.findFirst({
          where: { id: data.bankAccountId, userId },
        });
        if (!existingBank) {
          throw new NotFoundError("Bank account not found");
        }
        resolvedBankAccountId = existingBank.id;
      } else {
        const bankAccount = await tx.bankAccount.upsert({
          where: {
            userId_accountNumber: {
              userId,
              accountNumber: data.accountNumber!,
            },
          },
          create: {
            userId,
            bankName: data.bankName!,
            accountNumber: data.accountNumber!,
            accountName: data.accountName!,
          },
          update: {
            bankName: data.bankName!,
            accountName: data.accountName!,
          },
        });
        resolvedBankAccountId = bankAccount.id;
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balanceKobo: { decrement: amountKobo },
          lockedBalanceKobo: { increment: amountKobo },
        },
      });

      const request = await tx.disbursementRequest.create({
        data: {
          userId,
          amountKobo,
          disbursementType: data.disbursementType as DisbursementType,
          bankAccountId: resolvedBankAccountId,
          relatedCycleId: data.relatedCycleId || null,
          status: DisbursementStatus.PENDING,
        },
      });

      return {
        requestId: request.id,
        status: request.status,
        amountKobo: request.amountKobo.toString(),
        disbursementType: request.disbursementType,
      };
    });
  }

  static async resolveWithdrawal(
    requestId: string,
    adminId: string,
    status: "APPROVED" | "TRANSFERRED" | "COMPLETED" | "REJECTED",
    adminNotes?: string
  ) {
    return await prisma.$transaction(async (tx) => {
      const existingRequest = await tx.disbursementRequest.findUnique({
        where: { id: requestId },
        include: { bankAccount: true, cycle: true },
      });

      if (!existingRequest) {
        throw new NotFoundError("Withdrawal request not found");
      }

      if (status === "TRANSFERRED" || status === "COMPLETED") {
        const expectedCurrentStatus =
          status === "TRANSFERRED"
            ? DisbursementStatus.APPROVED
            : { in: [DisbursementStatus.APPROVED, DisbursementStatus.TRANSFERRED] };

        const dbStatus =
          status === "TRANSFERRED"
            ? DisbursementStatus.TRANSFERRED
            : DisbursementStatus.COMPLETED;

        const claimed = await tx.disbursementRequest.updateMany({
          where: {
            id: requestId,
            status: expectedCurrentStatus,
          },
          data: {
            status: dbStatus,
            processedAt: new Date(),
            ...(adminNotes ? { adminNote: adminNotes } : {}),
          },
        });

        if (claimed.count === 0) {
          throw new ConflictError("Invalid or already processed request");
        }

        return {
          requestId: existingRequest.id,
          status,
        };
      }

      if (existingRequest.status !== DisbursementStatus.PENDING) {
        throw new ConflictError("Invalid or already processed request");
      }

      if (status === "APPROVED") {
        // Approval rule: nobody, including admin, can approve a request that touches locked capital (FULL_DIVESTMENT) until the related cycle is COMPLETED.
        if (existingRequest.disbursementType === DisbursementType.FULL_DIVESTMENT) {
          let relatedCycle = existingRequest.cycle;
          if (!relatedCycle && existingRequest.relatedCycleId) {
            relatedCycle = await tx.investmentCycle.findUnique({
              where: { id: existingRequest.relatedCycleId },
            });
          }

          if (relatedCycle) {
            if (relatedCycle.status !== CycleStatus.COMPLETED) {
              throw new BadRequestError("Cannot approve full divestment request until related cycle is COMPLETED");
            }
          } else {
            // Check if user has active/closing investments in any cycle
            const activeInvestment = await tx.shareholderInvestment.findFirst({
              where: {
                userId: existingRequest.userId,
                cycle: {
                  status: { in: [CycleStatus.OPEN_FOR_INVESTMENT, CycleStatus.ACTIVE, CycleStatus.CLOSING] },
                },
              },
              include: { cycle: true },
            });

            if (activeInvestment && activeInvestment.cycle.status !== CycleStatus.COMPLETED) {
              throw new BadRequestError("Cannot approve full divestment request until related cycle is COMPLETED");
            }
          }
        }
      }

      const dbStatus = status === "APPROVED" 
        ? DisbursementStatus.APPROVED 
        : DisbursementStatus.REJECTED;

      const claimed = await tx.disbursementRequest.updateMany({
        where: {
          id: requestId,
          status: DisbursementStatus.PENDING,
        },
        data: {
          status: dbStatus,
          approvedById: adminId,
          processedAt: new Date(),
          adminNote: adminNotes || null,
          rejectionReason: status === "REJECTED" ? (adminNotes || null) : null,
        },
      });

      if (claimed.count === 0) {
        throw new ConflictError("Invalid or already processed request");
      }

      if (status === "APPROVED") {
        await tx.transaction.create({
          data: {
            userId: existingRequest.userId,
            transactionType: TransactionType.WITHDRAWAL,
            amountKobo: existingRequest.amountKobo,
            transactionStatus: TransactionStatus.COMPLETED,
            narration: `Withdrawal to ${existingRequest.bankAccount.bankName} - ${existingRequest.bankAccount.accountNumber}`,
            relatedEntityType: "DISBURSEMENT_REQUEST",
            relatedEntityId: existingRequest.id,
          },
        });

        await tx.wallet.update({
          where: { userId: existingRequest.userId },
          data: {
            lockedBalanceKobo: { decrement: existingRequest.amountKobo },
          },
        });
      } else {
        await tx.wallet.update({
          where: { userId: existingRequest.userId },
          data: {
            lockedBalanceKobo: { decrement: existingRequest.amountKobo },
            balanceKobo: { increment: existingRequest.amountKobo },
          },
        });
      }

      return {
        requestId: existingRequest.id,
        status: status,
      };
    });
  }

  // ==========================================
  // TRANSACTION HISTORY
  // ==========================================

  static async getTransactions(userId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId },
        select: {
          id: true,
          transactionRef: true,
          transactionType: true,
          amountKobo: true,
          transactionStatus: true,
          narration: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.transaction.count({ where: { userId } }),
    ]);

    return {
      transactions: transactions.map((tx) => ({
        ...tx,
        amountKobo: tx.amountKobo.toString(),
      })),
      total,
      page,
      limit,
    };
  }

  // ==========================================
  // TRANSACTION STATUS (for post-payment polling)
  // ==========================================

  static async getTransactionStatus(reference: string, userId: string) {
    const transaction = await prisma.transaction.findFirst({
      where: { transactionRef: reference, userId },
      select: {
        transactionRef: true,
        transactionType: true,
        amountKobo: true,
        transactionStatus: true,
        createdAt: true,
      },
    });

    if (!transaction) {
      throw new NotFoundError("Transaction not found");
    }

    return {
      ...transaction,
      amountKobo: transaction.amountKobo.toString(),
    };
  }

  // ==========================================
  // ADMIN OPERATIONS
  // ==========================================

  static async adminAdjust(
    userId: string,
    amountKobo: number,
    narration: string,
    adminId: string
  ) {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundError("User not found");

      const wallet = await tx.wallet.upsert({
        where: { userId },
        create: { userId, balanceKobo: 0n, lockedBalanceKobo: 0n },
        update: {},
      });

      const bigAmount = BigInt(amountKobo);

      if (amountKobo < 0) {
        if (wallet.balanceKobo + bigAmount < 0n) {
          throw new BadRequestError("Insufficient balance for debit");
        }
      }

      await tx.wallet.update({
        where: { userId },
        data: {
          balanceKobo: { increment: bigAmount },
        },
      });

      const transaction = await tx.transaction.create({
        data: {
          userId,
          transactionType: amountKobo > 0 ? TransactionType.CAPITAL_RETURN : TransactionType.WITHDRAWAL,
          amountKobo: BigInt(Math.abs(amountKobo)),
          transactionStatus: TransactionStatus.COMPLETED,
          narration,
        },
      });

      return {
        adjusted: true,
        transactionId: transaction.id,
        newBalance: (wallet.balanceKobo + bigAmount).toString(),
      };
    });
  }

  static async listWithdrawals(status?: string, page: number = 1, limit: number = 20) {
    const where: any = {};
    if (status === "PROCESSED") {
      where.status = { in: [DisbursementStatus.TRANSFERRED, DisbursementStatus.COMPLETED] };
    } else if (status) {
      where.status = status as DisbursementStatus;
    }

    const [requests, total, groupedCounts] = await Promise.all([
      prisma.disbursementRequest.findMany({
        where,
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
          bankAccount: true,
        },
        orderBy: { requestedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.disbursementRequest.count({ where }),
      prisma.disbursementRequest.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const counts: Record<DisbursementStatus, number> = {
      PENDING: 0,
      APPROVED: 0,
      TRANSFERRED: 0,
      COMPLETED: 0,
      REJECTED: 0,
    };

    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
    }

    return {
      data: requests.map((r: any) => ({
        id: r.id,
        userId: r.userId,
        userName: `${r.user.firstName} ${r.user.lastName}`,
        userEmail: r.user.email,
        amountKobo: r.amountKobo.toString(),
        disbursementType: r.disbursementType,
        bankName: r.bankAccount?.bankName,
        accountNumber: r.bankAccount?.accountNumber,
        accountName: r.bankAccount?.accountName,
        status: r.status,
        adminNote: r.adminNote,
        rejectionReason:
          r.status === DisbursementStatus.REJECTED
            ? r.rejectionReason || r.adminNote || null
            : r.rejectionReason || null,
        requestedAt: r.requestedAt.toISOString(),
        processedAt: r.processedAt?.toISOString(),
      })),
      counts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}