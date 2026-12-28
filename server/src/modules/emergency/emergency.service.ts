import {
  CycleStatus,
  DisbursementStatus,
  KycStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/errors";
import { serializeBigInts } from "../shared/serializer";
import { generateTransactionRef } from "../../utils/transactionRef";
import type {
  CreateEmergencyRequestInput,
  ResolveEmergencyRequestInput,
} from "./emergency.validation";

export default class EmergencyService {
  private static async getUserFundingSummary(userId: string) {
    const [wallet, cycleInvestments, pendingCount, savedBankAccounts] = await Promise.all([
      prisma.wallet.findUnique({
        where: { userId },
        select: { balanceKobo: true, lockedBalanceKobo: true },
      }),
      prisma.shareholderInvestment.findMany({
        where: {
          userId,
          amountInvestedKobo: { gt: 0n },
          cycle: { status: { not: CycleStatus.COMPLETED } },
        },
        select: { amountInvestedKobo: true },
      }),
      prisma.emergencyDisbursementRequest.count({
        where: { userId, status: DisbursementStatus.PENDING },
      }),
      prisma.bankAccount.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          bankName: true,
          accountNumber: true,
          accountName: true,
          isDefault: true,
        },
      }),
    ]);

    const spendableKobo = wallet?.balanceKobo ?? 0n;
    const cycleLockedKobo = cycleInvestments.reduce(
      (sum, inv) => sum + inv.amountInvestedKobo,
      0n
    );

    return {
      spendableKobo: spendableKobo.toString(),
      cycleLockedKobo: cycleLockedKobo.toString(),
      maxEmergencyKobo: (spendableKobo + cycleLockedKobo).toString(),
      hasPendingRequest: pendingCount > 0,
      savedBankAccounts,
    };
  }

  static async listMyRequests(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [requests, total, summary] = await Promise.all([
      prisma.emergencyDisbursementRequest.findMany({
        where: { userId },
        include: {
          bankAccount: {
            select: {
              id: true,
              bankName: true,
              accountNumber: true,
              accountName: true,
            },
          },
        },
        orderBy: { requestedAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.emergencyDisbursementRequest.count({ where: { userId } }),
      this.getUserFundingSummary(userId),
    ]);

    return serializeBigInts({
      data: requests.map((r) => ({
        id: r.id,
        amountKobo: r.amountKobo.toString(),
        reason: r.reason,
        status: r.status,
        bankAccount: r.bankAccount,
        adminNote: r.adminNote,
        rejectionReason: r.rejectionReason,
        requestedAt: r.requestedAt.toISOString(),
        processedAt: r.processedAt ? r.processedAt.toISOString() : null,
      })),
      summary,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  static async createRequest(userId: string, data: CreateEmergencyRequestInput) {
    const amountKobo = BigInt(data.amountKobo);

    return await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, status: true },
        });
        if (!user) throw new NotFoundError("User not found");
        if (user.status !== "ACTIVE") {
          throw new ForbiddenError("Your account is not active.");
        }

        const verifiedKyc = await tx.kycProfile.findFirst({
          where: { userId, isActive: true, kycStatus: KycStatus.VERIFIED },
          select: { id: true },
        });
        if (!verifiedKyc) {
          throw new ForbiddenError(
            "KYC verification is required before submitting an emergency request."
          );
        }

        const existingPending = await tx.emergencyDisbursementRequest.findFirst({
          where: { userId, status: DisbursementStatus.PENDING },
          select: { id: true },
        });
        if (existingPending) {
          throw new ConflictError(
            "You already have a pending emergency disbursement request under review."
          );
        }

        const [wallet, activeInvestments] = await Promise.all([
          tx.wallet.findUnique({
            where: { userId },
            select: { balanceKobo: true },
          }),
          tx.shareholderInvestment.findMany({
            where: {
              userId,
              amountInvestedKobo: { gt: 0n },
              cycle: { status: { not: CycleStatus.COMPLETED } },
            },
            select: { amountInvestedKobo: true },
          }),
        ]);

        const spendableKobo = wallet?.balanceKobo ?? 0n;
        const cycleLockedKobo = activeInvestments.reduce(
          (sum, inv) => sum + inv.amountInvestedKobo,
          0n
        );
        const maxEmergencyKobo = spendableKobo + cycleLockedKobo;

        if (maxEmergencyKobo <= 0n) {
          throw new BadRequestError("You have no available or cycle-locked funds to withdraw.");
        }
        if (amountKobo > maxEmergencyKobo) {
          throw new BadRequestError(
            "Requested amount exceeds your total wallet and active cycle balance."
          );
        }

        let resolvedBankAccountId: string;
        if (data.bankAccountId) {
          const existingBank = await tx.bankAccount.findFirst({
            where: { id: data.bankAccountId, userId },
          });
          if (!existingBank) throw new NotFoundError("Bank account not found");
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

        const request = await tx.emergencyDisbursementRequest.create({
          data: {
            userId,
            bankAccountId: resolvedBankAccountId,
            amountKobo,
            reason: data.reason,
            status: DisbursementStatus.PENDING,
          },
          include: {
            bankAccount: {
              select: {
                id: true,
                bankName: true,
                accountNumber: true,
                accountName: true,
              },
            },
          },
        });

        await tx.notification.create({
          data: {
            userId,
            title: "Emergency Request Submitted",
            message: `Your emergency disbursement request of ₦${(
              Number(amountKobo) / 100
            ).toLocaleString("en-NG", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} has been received and is pending review.`,
            link: "/user/emergency",
          },
        });

        return serializeBigInts({
          id: request.id,
          amountKobo: request.amountKobo.toString(),
          reason: request.reason,
          status: request.status,
          bankAccount: request.bankAccount,
          requestedAt: request.requestedAt.toISOString(),
        });
      },
      { isolationLevel: "Serializable" }
    );
  }

  static async listAdminRequests(status?: string, page = 1, limit = 20) {
    const where: Record<string, unknown> = {};
    if (status === "PROCESSED") {
      where.status = {
        in: [DisbursementStatus.TRANSFERRED, DisbursementStatus.COMPLETED],
      };
    } else if (status) {
      where.status = status as DisbursementStatus;
    }

    const [requests, total, groupedCounts] = await Promise.all([
      prisma.emergencyDisbursementRequest.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNumber: true,
            },
          },
          bankAccount: true,
          approvedBy: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: { requestedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.emergencyDisbursementRequest.count({ where }),
      prisma.emergencyDisbursementRequest.groupBy({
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
      data: requests.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: `${r.user.firstName} ${r.user.lastName}`.trim(),
        userEmail: r.user.email,
        userPhone: r.user.phoneNumber,
        amountKobo: r.amountKobo.toString(),
        reason: r.reason,
        bankName: r.bankAccount.bankName,
        accountNumber: r.bankAccount.accountNumber,
        accountName: r.bankAccount.accountName,
        status: r.status,
        adminNote: r.adminNote,
        rejectionReason:
          r.status === DisbursementStatus.REJECTED
            ? r.rejectionReason || r.adminNote || null
            : r.rejectionReason || null,
        approvedByName: r.approvedBy
          ? `${r.approvedBy.firstName} ${r.approvedBy.lastName}`.trim()
          : null,
        requestedAt: r.requestedAt.toISOString(),
        processedAt: r.processedAt ? r.processedAt.toISOString() : null,
      })),
      counts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  static async resolveRequest(
    requestId: string,
    adminId: string,
    input: ResolveEmergencyRequestInput
  ) {
    const { status, adminNotes, rejectionReason } = input;
    const resolvedNote = adminNotes || rejectionReason || undefined;

    return await prisma.$transaction(
      async (tx) => {
        const existing = await tx.emergencyDisbursementRequest.findUnique({
          where: { id: requestId },
          include: { bankAccount: true },
        });

        if (!existing) {
          throw new NotFoundError("Emergency request not found");
        }

        const amountNairaFormatted = (
          Number(existing.amountKobo) / 100
        ).toLocaleString("en-NG", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

        if (status === "TRANSFERRED" || status === "COMPLETED") {
          const expectedCurrentStatus =
            status === "TRANSFERRED"
              ? DisbursementStatus.APPROVED
              : { in: [DisbursementStatus.APPROVED, DisbursementStatus.TRANSFERRED] };

          const dbStatus =
            status === "TRANSFERRED"
              ? DisbursementStatus.TRANSFERRED
              : DisbursementStatus.COMPLETED;

          const claimed = await tx.emergencyDisbursementRequest.updateMany({
            where: { id: requestId, status: expectedCurrentStatus },
            data: {
              status: dbStatus,
              processedAt: new Date(),
              ...(resolvedNote ? { adminNote: resolvedNote } : {}),
            },
          });

          if (claimed.count === 0) {
            throw new ConflictError("Invalid or already processed emergency request");
          }

          if (status === "TRANSFERRED") {
            await tx.notification.create({
              data: {
                userId: existing.userId,
                title: "Emergency Payout Transferred",
                message: `₦${amountNairaFormatted} for your emergency request has been transferred to ${existing.bankAccount.bankName} (${existing.bankAccount.accountNumber}).`,
                link: "/user/emergency",
              },
            });
          }

          return { requestId: existing.id, status };
        }

        if (existing.status !== DisbursementStatus.PENDING) {
          throw new ConflictError("Invalid or already processed emergency request");
        }

        if (status === "REJECTED") {
          const claimed = await tx.emergencyDisbursementRequest.updateMany({
            where: { id: requestId, status: DisbursementStatus.PENDING },
            data: {
              status: DisbursementStatus.REJECTED,
              approvedById: adminId,
              processedAt: new Date(),
              adminNote: resolvedNote || null,
              rejectionReason: resolvedNote || null,
            },
          });

          if (claimed.count === 0) {
            throw new ConflictError("Invalid or already processed emergency request");
          }

          await tx.notification.create({
            data: {
              userId: existing.userId,
              title: "Emergency Request Rejected",
              message: `Your emergency request of ₦${amountNairaFormatted} was rejected. Reason: ${resolvedNote}`,
              link: "/user/emergency",
            },
          });

          return { requestId: existing.id, status: "REJECTED" };
        }

        // APPROVED: atomically claim PENDING -> APPROVED, then deduct from spendable balance first and active cycle investments second
        const claimed = await tx.emergencyDisbursementRequest.updateMany({
          where: { id: requestId, status: DisbursementStatus.PENDING },
          data: {
            status: DisbursementStatus.APPROVED,
            approvedById: adminId,
            processedAt: new Date(),
            adminNote: resolvedNote || null,
          },
        });

        if (claimed.count === 0) {
          throw new ConflictError("Invalid or already processed emergency request");
        }

        const [wallet, activeInvestments] = await Promise.all([
          tx.wallet.findUnique({ where: { userId: existing.userId } }),
          tx.shareholderInvestment.findMany({
            where: {
              userId: existing.userId,
              amountInvestedKobo: { gt: 0n },
              cycle: { status: { not: CycleStatus.COMPLETED } },
            },
            include: {
              cycle: { select: { id: true, pricePerShareKobo: true } },
            },
            orderBy: { createdAt: "asc" },
          }),
        ]);

        const spendableKobo = wallet?.balanceKobo ?? 0n;
        const cycleLockedKobo = activeInvestments.reduce(
          (sum, inv) => sum + inv.amountInvestedKobo,
          0n
        );

        if (spendableKobo + cycleLockedKobo < existing.amountKobo) {
          throw new BadRequestError(
            "Insufficient wallet and active cycle funds remaining to approve this emergency request"
          );
        }

        const fromBalance =
          existing.amountKobo <= spendableKobo ? existing.amountKobo : spendableKobo;
        const fromCycles = existing.amountKobo - fromBalance;

        if (fromBalance > 0n && wallet) {
          await tx.wallet.update({
            where: { id: wallet.id },
            data: { balanceKobo: { decrement: fromBalance } },
          });
        }

        if (fromCycles > 0n) {
          if (!wallet || wallet.lockedBalanceKobo < fromCycles) {
            throw new BadRequestError(
              "Locked wallet balance is lower than required cycle liquidation amount"
            );
          }

          await tx.wallet.update({
            where: { id: wallet.id },
            data: { lockedBalanceKobo: { decrement: fromCycles } },
          });

          let remainingToDeduct = fromCycles;
          for (const inv of activeInvestments) {
            if (remainingToDeduct <= 0n) break;
            const deduct =
              inv.amountInvestedKobo <= remainingToDeduct
                ? inv.amountInvestedKobo
                : remainingToDeduct;
            const newAmount = inv.amountInvestedKobo - deduct;
            const newShares =
              inv.cycle.pricePerShareKobo > 0n
                ? newAmount / inv.cycle.pricePerShareKobo
                : 0n;

            await tx.shareholderInvestment.update({
              where: { id: inv.id },
              data: {
                amountInvestedKobo: newAmount,
                sharesAllocated: newShares,
              },
            });

            remainingToDeduct -= deduct;
          }
        }

        await tx.transaction.create({
          data: {
            transactionRef: generateTransactionRef(),
            userId: existing.userId,
            transactionType: TransactionType.EMERGENCY_WITHDRAWAL,
            amountKobo: existing.amountKobo,
            transactionStatus: TransactionStatus.COMPLETED,
            narration: `Emergency withdrawal to ${existing.bankAccount.bankName} - ${existing.bankAccount.accountNumber}`,
            relatedEntityType: "EMERGENCY_DISBURSEMENT_REQUEST",
            relatedEntityId: existing.id,
          },
        });

        await tx.notification.create({
          data: {
            userId: existing.userId,
            title: "Emergency Request Approved",
            message: `Your emergency request of ₦${amountNairaFormatted} has been approved and queued for transfer.`,
            link: "/user/emergency",
          },
        });

        return { requestId: existing.id, status: "APPROVED" };
      },
      { isolationLevel: "Serializable" }
    );
  }
}
