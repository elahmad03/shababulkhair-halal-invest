/**
 * cycle.service.ts — Investment Cycle lifecycle and share investments
 * Ventures → venture.service.ts | Ledger → ledger.service.ts
 */

import {
  AccountStatus,
  CycleStatus,
  DisbursementStatus,
  DisbursementType,
  DistributionStatus,
  KycStatus,
  Prisma,
  TransactionStatus,
  TransactionType,
  LedgerEntryType,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors";
import { generateTransactionRef } from "../../utils/transactionRef";
import { notifyCycleOpened, notifyCycleClosed } from "./cycle.notifications";
import type {
  CreateCycleInput,
  UpdateCycleInput,
  CompleteCycleInput,
  UpdateCycleStatusInput,
  DistributeProfitInput,
} from "./cycle.validation";
import { autoInvestQueue } from "../../jobs/queues/autoInvest.queue";
import { toKobo } from "../shared/money";
import { serializeBigInts } from "../shared/serializer";

const BULK_TX_OPTIONS = { maxWait: 10_000, timeout: 60_000 } as const;
const TX_UPDATE_BATCH_SIZE = 25;

async function runInBatches<T>(
  items: T[],
  batchSize: number,
  fn: (item: T) => Promise<unknown>
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    await Promise.all(items.slice(i, i + batchSize).map(fn));
  }
}
import { signCloudinaryAssetUrl } from "../../utils/cloudinaryUrl";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  if (local.length >= 4) {
    return `${local.slice(0, 2)}***${local.slice(-2)}@${domain}`;
  }
  if (local.length >= 2) {
    return `${local[0]}***${local.slice(-1)}@${domain}`;
  }
  return `***@${domain}`;
}

function formatKoboAmount(kobo: bigint): string {
  const naira = kobo / 100n;
  const rem = kobo % 100n;
  return `${naira.toLocaleString("en-NG")}.${rem.toString().padStart(2, "0")}`;
}

function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length >= 6) {
    return `${trimmed.slice(0, 3)}***${trimmed.slice(-3)}`;
  }
  return "***";
}

function maskContact(email?: string | null, phoneNumber?: string | null): string | null {
  if (email && email.trim()) return maskEmail(email.trim());
  if (phoneNumber && phoneNumber.trim()) return maskPhone(phoneNumber.trim());
  return null;
}

interface InvestmentUserRaw {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phoneNumber: string | null;
  role: string;
}

function maskInvestmentUser<T extends { user?: InvestmentUserRaw }>(inv: T) {
  if (!inv.user) return inv;
  const { email, phoneNumber, ...safeUser } = inv.user;
  return {
    ...inv,
    user: {
      ...safeUser,
      contact: maskContact(email, phoneNumber),
    },
  };
}

export interface AutoInvestUserResult {
  status: "INVESTED" | "SKIPPED";
  reason?: "INELIGIBLE" | "ZERO_BALANCE" | "BELOW_ONE_SHARE";
  cycleName: string;
  sharesAdded: number;
  totalShares: number;
  amountInvestedKobo: string;
  alreadyProcessed?: boolean;
}

export default class CycleService {
  // ── CREATE ────────────────────────────────────────────────────────────────

  static async createCycle(input: CreateCycleInput) {
    const cycle = await prisma.investmentCycle.create({
      data: {
        cycleName: input.cycleName,
        pricePerShareKobo: toKobo(input.pricePerShareNaira ?? 10_000),
        fundingOpensAt: input.fundingOpensAt ? new Date(input.fundingOpensAt) : null,
        fundingClosesAt: input.fundingClosesAt ? new Date(input.fundingClosesAt) : null,
        activeStartsAt: input.activeStartsAt ? new Date(input.activeStartsAt) : null,
        activeEndsAt: input.activeEndsAt ? new Date(input.activeEndsAt) : null,
        description: input.description ?? null,
        status: CycleStatus.PENDING,
      },
    });
    return serializeBigInts(cycle);
  }

  // ── UPDATE (PENDING only) ─────────────────────────────────────────────────

  static async updateCycle(cycleId: string, input: UpdateCycleInput) {
    const cycle = await prisma.investmentCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw new NotFoundError("Cycle not found");
    if (cycle.status !== CycleStatus.PENDING) {
      throw new BadRequestError(
        `Cannot update cycle details — only PENDING cycles can be edited (current status: "${cycle.status}")`
      );
    }

    const updated = await prisma.investmentCycle.update({
      where: { id: cycleId },
      data: {
        ...(input.cycleName && { cycleName: input.cycleName }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.fundingOpensAt !== undefined && { 
          fundingOpensAt: input.fundingOpensAt ? new Date(input.fundingOpensAt) : null 
        }),
        ...(input.fundingClosesAt !== undefined && { 
          fundingClosesAt: input.fundingClosesAt ? new Date(input.fundingClosesAt) : null 
        }),
        ...(input.activeStartsAt !== undefined && { 
          activeStartsAt: input.activeStartsAt ? new Date(input.activeStartsAt) : null 
        }),
        ...(input.activeEndsAt !== undefined && { 
          activeEndsAt: input.activeEndsAt ? new Date(input.activeEndsAt) : null 
        }),
      },
    });
    return serializeBigInts(updated);
  }

  // ── STATUS TRANSITIONS ────────────────────────────────────────────────────

  static async updateCycleStatus(
    cycleId: string,
    input: UpdateCycleStatusInput,
    adminId: string
  ) {
    const cycle = await prisma.investmentCycle.findUnique({
      where: { id: cycleId },
      include: { investments: true },
    });

    if (!cycle) throw new NotFoundError("Cycle not found");
    if (cycle.status === input.status) {
      throw new ConflictError(`Cycle is already in ${input.status} status`);
    }

    // Validate forward-only transitions
    const statusOrder = [
      CycleStatus.PENDING,
      CycleStatus.OPEN_FOR_INVESTMENT,
      CycleStatus.ACTIVE,
      CycleStatus.CLOSING,
      CycleStatus.COMPLETED,
    ];
    const currentIndex = statusOrder.indexOf(cycle.status);
    const targetIndex = statusOrder.indexOf(input.status as CycleStatus);

    if (targetIndex <= currentIndex) {
      throw new BadRequestError(
        `Cannot transition from ${cycle.status} to ${input.status} — transitions must be forward only`
      );
    }

    // PENDING → OPEN_FOR_INVESTMENT
    if (cycle.status === CycleStatus.PENDING && input.status === CycleStatus.OPEN_FOR_INVESTMENT) {
      const updated = await prisma.investmentCycle.update({
        where: { id: cycleId },
        data: { status: CycleStatus.OPEN_FOR_INVESTMENT },
      });

      // Fire-and-forget: notify members (never throws)
      notifyCycleOpened({
        cycleId: updated.id,
        cycleName: updated.cycleName,
        pricePerShareKobo: updated.pricePerShareKobo,
        endDate: updated.fundingClosesAt ?? updated.activeEndsAt,
      });

      return serializeBigInts(updated);
    }

    // OPEN_FOR_INVESTMENT → ACTIVE
    if (cycle.status === CycleStatus.OPEN_FOR_INVESTMENT && input.status === CycleStatus.ACTIVE) {
      const activeCycle = await prisma.investmentCycle.findFirst({
        where: { status: CycleStatus.ACTIVE, id: { not: cycleId } },
      });
      if (activeCycle) {
        throw new ConflictError(
          `Another cycle ("${activeCycle.cycleName}") is already ACTIVE. Only one cycle can be ACTIVE at a time.`
        );
      }

      const updated = await prisma.investmentCycle.update({
        where: { id: cycleId },
        data: { status: CycleStatus.ACTIVE },
      });

      notifyCycleClosed({
        cycleId: updated.id,
        cycleName: updated.cycleName,
      });

      // Fire-and-forget: enqueue auto-invest job for opted-in members when cycle activates.
      // jobId = auto-invest-{cycleId} deduplicates the job — safe if called twice.
      autoInvestQueue
        .add(
          "auto-invest",
          { cycleId: updated.id },
          {
            jobId: `auto-invest-${updated.id}`,
            attempts: 3,
            backoff: { type: "exponential", delay: 5000 },
          }
        )
        .catch((err) => {
          console.error(
            `[CycleService] Failed to enqueue autoInvest job for cycle ${updated.id}:`,
            err
          );
        });

      return serializeBigInts(updated);
    }

    // ACTIVE → CLOSING
    if (cycle.status === CycleStatus.ACTIVE && input.status === CycleStatus.CLOSING) {
      const updated = await prisma.investmentCycle.update({
        where: { id: cycleId },
        data: { status: CycleStatus.CLOSING },
      });

      // Notify all investors
      const notificationData = cycle.investments.map((inv) => ({
        userId: inv.userId,
        title: "Disbursement Window Open",
        message: `${updated.cycleName} is closing. Please review your disbursement options.`,
        link: `/user/cycles/${cycleId}`,
      }));

      if (notificationData.length > 0) {
        await prisma.notification.createMany({ data: notificationData });
      }

      return serializeBigInts(updated);
    }

    // CLOSING → COMPLETED
    if (cycle.status === CycleStatus.CLOSING && input.status === CycleStatus.COMPLETED) {
      if (cycle.profitDistributionStatus !== DistributionStatus.COMPLETED) {
        throw new BadRequestError(
          "Cannot complete cycle — profit distribution must be finalized and recorded first"
        );
      }

      return await prisma.$transaction(async (tx) => {
        const positiveInvestments = cycle.investments.filter(
          (inv) => inv.amountInvestedKobo > 0n
        );

        await runInBatches(positiveInvestments, TX_UPDATE_BATCH_SIZE, (inv) =>
          tx.wallet.update({
            where: { userId: inv.userId },
            data: {
              lockedBalanceKobo: { decrement: inv.amountInvestedKobo },
              balanceKobo: { increment: inv.amountInvestedKobo },
            },
          })
        );

        if (positiveInvestments.length > 0) {
          await tx.transaction.createMany({
            data: positiveInvestments.map((inv) => ({
              transactionRef: generateTransactionRef(),
              userId: inv.userId,
              transactionType: TransactionType.CAPITAL_RETURN,
              amountKobo: inv.amountInvestedKobo,
              transactionStatus: TransactionStatus.COMPLETED,
              narration: `Capital return from completed cycle: ${cycle.cycleName}`,
              relatedEntityType: "INVESTMENT_CYCLE",
              relatedEntityId: cycleId,
            })),
          });
        }

        const updated = await tx.investmentCycle.update({
          where: { id: cycleId },
          data: { status: CycleStatus.COMPLETED },
        });

        return serializeBigInts(updated);
      }, BULK_TX_OPTIONS);
    }

    throw new BadRequestError(`Unsupported status transition from ${cycle.status} to ${input.status}`);
  }

  // ── PROFIT DISTRIBUTION & PAYOUT ───────────────────────────────────────────

  static async distributeProfit(
    cycleId: string,
    adminId: string,
    input: DistributeProfitInput
  ) {
    return await prisma.$transaction(async (tx) => {
      const cycle = await tx.investmentCycle.findUnique({
        where: { id: cycleId },
        include: { investments: true, businessVentures: true },
      });

      if (!cycle) throw new NotFoundError("Cycle not found");
      if (cycle.status !== CycleStatus.CLOSING) {
        throw new BadRequestError(
          `Cannot distribute profit — cycle status must be CLOSING, current status is "${cycle.status}"`
        );
      }
      if (cycle.profitDistributionStatus === DistributionStatus.COMPLETED) {
        throw new ConflictError("Profit already distributed for this cycle");
      }

      const existingDist = await tx.profitDistribution.findUnique({ where: { cycleId } });
      if (existingDist) {
        throw new ConflictError("Profit distribution record already exists for this cycle");
      }

      // Determine total profit
      let totalProfit = 0n;
      if (input.totalProfitKobo !== undefined) {
        totalProfit = BigInt(input.totalProfitKobo);
      } else if (input.totalProfitNaira !== undefined) {
        totalProfit = toKobo(input.totalProfitNaira);
      } else if (cycle.totalProfitRealizedKobo > 0n) {
        totalProfit = cycle.totalProfitRealizedKobo;
      } else if (cycle.businessVentures.length > 0) {
        totalProfit = cycle.businessVentures.reduce(
          (sum, v) => sum + v.profitRealizedKobo,
          0n
        );
      }

      if (totalProfit <= 0n) {
        throw new BadRequestError("Total profit must be greater than zero");
      }

      // Percentage calculation (normalized to basis points, max 2 decimal places)
      const normalizedInvestorPct = Number(input.investorProfitPercentage.toFixed(2));
      const investorBps = BigInt(Math.round(normalizedInvestorPct * 100));
      const totalBps = 10000n;

      let investorPoolKobo = (totalProfit * investorBps) / totalBps;
      let orgShareKobo = totalProfit - investorPoolKobo;
      const orgPercentage = Number((100 - normalizedInvestorPct).toFixed(2));

      // Proportional split across all ShareholderInvestment rows by amountInvestedKobo
      const totalInvestedKobo = cycle.investments.reduce(
        (sum, i) => sum + i.amountInvestedKobo,
        0n
      );

      let allocatedPayoutSum = 0n;
      const investorPayouts = cycle.investments.map((inv) => {
        const payout = totalInvestedKobo > 0n
          ? (investorPoolKobo * inv.amountInvestedKobo) / totalInvestedKobo
          : 0n;
        allocatedPayoutSum += payout;
        return {
          inv,
          payout,
        };
      });

      // Handle rounding so payouts sum exactly to pool (remainder to largest holder or org)
      const remainder = investorPoolKobo - allocatedPayoutSum;
      if (remainder > 0n) {
        if (investorPayouts.length > 0) {
          let largestIdx = 0;
          for (let i = 1; i < investorPayouts.length; i++) {
            if (investorPayouts[i].inv.amountInvestedKobo > investorPayouts[largestIdx].inv.amountInvestedKobo) {
              largestIdx = i;
            }
          }
          investorPayouts[largestIdx].payout += remainder;
        } else {
          orgShareKobo += remainder;
          investorPoolKobo -= remainder;
        }
      }

      // 1. Create ProfitDistribution audit record with Decimal(5,2)
      const distribution = await tx.profitDistribution.create({
        data: {
          cycleId,
          authorisedById: adminId,
          investorProfitPercentage: new Prisma.Decimal(normalizedInvestorPct.toFixed(2)),
          orgProfitPercentage: new Prisma.Decimal(orgPercentage.toFixed(2)),
          totalProfitKobo: totalProfit,
          investorProfitPoolKobo: investorPoolKobo,
          orgProfitShareKobo: orgShareKobo,
          notes: input.notes ?? null,
        },
      });

      // 2. Credit member wallets with profit only, record PROFIT_DISTRIBUTION txn, update profitEarnedKobo, create ProfitDistributionItem
      const positivePayoutUserIds = investorPayouts
        .filter(({ payout }) => payout > 0n)
        .map(({ inv }) => inv.userId);

      const autoWithdrawUsers =
        positivePayoutUserIds.length > 0
          ? await tx.user.findMany({
              where: {
                id: { in: positivePayoutUserIds },
                preferences: { is: { autoWithdrawProfit: true } },
              },
              select: {
                id: true,
                status: true,
                preferences: {
                  select: {
                    autoWithdrawProfit: true,
                    autoWithdrawBankAccount: {
                      select: {
                        id: true,
                        bankName: true,
                        accountNumber: true,
                      },
                    },
                  },
                },
                kycProfiles: {
                  where: { isActive: true, kycStatus: KycStatus.VERIFIED },
                  select: { id: true },
                  take: 1,
                },
                bankAccounts: {
                  orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
                  select: {
                    id: true,
                    bankName: true,
                    accountNumber: true,
                  },
                  take: 1,
                },
              },
            })
          : [];

      const autoWithdrawUserMap = new Map(autoWithdrawUsers.map((u) => [u.id, u]));

      const walletUpdates: Array<{
        userId: string;
        data: {
          balanceKobo?: { increment: bigint };
          lockedBalanceKobo?: { increment: bigint };
        };
      }> = [];
      const transactionRows: Prisma.TransactionCreateManyInput[] = [];
      const disbursementRows: Prisma.DisbursementRequestCreateManyInput[] = [];
      const notificationRows: Prisma.NotificationCreateManyInput[] = [];
      const distributionItemRows: Prisma.ProfitDistributionItemCreateManyInput[] = [];

      for (const { inv, payout } of investorPayouts) {
        if (payout > 0n) {
          transactionRows.push({
            transactionRef: generateTransactionRef(),
            userId: inv.userId,
            transactionType: TransactionType.PROFIT_DISTRIBUTION,
            amountKobo: payout,
            transactionStatus: TransactionStatus.COMPLETED,
            narration: `Profit yield from ${cycle.cycleName}`,
            relatedEntityType: "INVESTMENT_CYCLE",
            relatedEntityId: cycleId,
          });

          const autoUser = autoWithdrawUserMap.get(inv.userId);
          let autoWithdrawLocked = false;

          if (autoUser?.preferences?.autoWithdrawProfit) {
            const payoutFormatted = formatKoboAmount(payout);
            const targetBank =
              autoUser.preferences.autoWithdrawBankAccount ?? autoUser.bankAccounts[0] ?? null;

            if (autoUser.status !== AccountStatus.ACTIVE) {
              // Skip automatic withdrawal requests for non-active accounts.
            } else if (autoUser.kycProfiles.length === 0) {
              notificationRows.push({
                userId: inv.userId,
                title: "Auto-Withdraw Profit Skipped",
                message: `Your ₦${payoutFormatted} profit from ${cycle.cycleName} was credited to your wallet, but auto-withdrawal was skipped because your KYC verification is not active.`,
                link: "/user/onboarding/kyc",
              });
            } else if (!targetBank) {
              notificationRows.push({
                userId: inv.userId,
                title: "Auto-Withdraw Profit Skipped",
                message: `Your ₦${payoutFormatted} profit from ${cycle.cycleName} was credited to your wallet, but auto-withdrawal was skipped because no bank account is configured.`,
                link: "/user/profile?tab=settings",
              });
            } else {
              autoWithdrawLocked = true;
              disbursementRows.push({
                userId: inv.userId,
                bankAccountId: targetBank.id,
                amountKobo: payout,
                disbursementType: DisbursementType.PROFIT_ONLY,
                relatedCycleId: cycleId,
                status: DisbursementStatus.PENDING,
              });
              notificationRows.push({
                userId: inv.userId,
                title: "Auto-Withdraw Profit Requested",
                message: `Your ₦${payoutFormatted} profit from ${cycle.cycleName} was automatically submitted for withdrawal to ${targetBank.bankName} (${targetBank.accountNumber}) and is awaiting admin approval.`,
                link: "/user/wallet",
              });
            }
          }

          walletUpdates.push({
            userId: inv.userId,
            data: autoWithdrawLocked
              ? { lockedBalanceKobo: { increment: payout } }
              : { balanceKobo: { increment: payout } },
          });
        }

        distributionItemRows.push({
          distributionId: distribution.id,
          userId: inv.userId,
          investedKobo: inv.amountInvestedKobo,
          payoutKobo: payout,
        });
      }

      await runInBatches(investorPayouts, TX_UPDATE_BATCH_SIZE, ({ inv, payout }) =>
        tx.shareholderInvestment.update({
          where: { id: inv.id },
          data: { profitEarnedKobo: { increment: payout } },
        })
      );

      await runInBatches(walletUpdates, TX_UPDATE_BATCH_SIZE, (w) =>
        tx.wallet.update({
          where: { userId: w.userId },
          data: w.data,
        })
      );

      if (transactionRows.length > 0) {
        await tx.transaction.createMany({ data: transactionRows });
      }
      if (disbursementRows.length > 0) {
        await tx.disbursementRequest.createMany({ data: disbursementRows });
      }
      if (notificationRows.length > 0) {
        await tx.notification.createMany({ data: notificationRows });
      }
      if (distributionItemRows.length > 0) {
        await tx.profitDistributionItem.createMany({ data: distributionItemRows });
      }

      // 3. Write org share as an INCOME row in OrganizationalLedger with running balance
      const lastLedger = await tx.organizationalLedger.findFirst({
        orderBy: { createdAt: "desc" },
      });
      const previousRunningBalance = lastLedger ? lastLedger.runningBalanceKobo : 0n;
      const newRunningBalance = previousRunningBalance + orgShareKobo;

      await tx.organizationalLedger.create({
        data: {
          entryType: LedgerEntryType.INCOME,
          source: `Org profit share from cycle: ${cycle.cycleName}`,
          amountKobo: orgShareKobo,
          date: new Date(),
          relatedCycleId: cycleId,
          recordedById: adminId,
          runningBalanceKobo: newRunningBalance,
        },
      });

      // 4. Mark cycle as distribution completed
      const updated = await tx.investmentCycle.update({
        where: { id: cycleId },
        data: {
          profitDistributionStatus: DistributionStatus.COMPLETED,
          totalProfitRealizedKobo: totalProfit,
          investorProfitPoolKobo: investorPoolKobo,
          orgProfitShareKobo: orgShareKobo,
        },
      });

      return serializeBigInts({ cycle: updated, distribution });
    }, BULK_TX_OPTIONS);
  }

  // ── HELPER SHORTCUTS ──────────────────────────────────────────────────────

  static async openCycle(cycleId: string, adminId: string) {
    return this.updateCycleStatus(
      cycleId,
      { status: CycleStatus.OPEN_FOR_INVESTMENT },
      adminId
    );
  }

  static async activateCycle(cycleId: string, adminId: string) {
    return this.updateCycleStatus(
      cycleId,
      { status: CycleStatus.ACTIVE },
      adminId
    );
  }

  static async completeCycle(
    cycleId: string,
    adminId: string,
    input: CompleteCycleInput
  ) {
    const cycle = await prisma.investmentCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw new NotFoundError("Cycle not found");

    if (cycle.status === CycleStatus.ACTIVE) {
      await this.updateCycleStatus(cycleId, { status: CycleStatus.CLOSING }, adminId);
    }

    if (cycle.profitDistributionStatus !== DistributionStatus.COMPLETED) {
      await this.distributeProfit(cycleId, adminId, {
        investorProfitPercentage: input.investorProfitPercent,
        notes: "Automated distribution during completion",
      });
    }

    return this.updateCycleStatus(cycleId, { status: CycleStatus.COMPLETED }, adminId);
  }

  // ── SHARE PURCHASE / INVEST ───────────────────────────────────────────────

  private static async recordCycleInvestment(
    tx: Prisma.TransactionClient,
    params: {
      userId: string;
      cycleId: string;
      cycleName: string;
      pricePerShareKobo: bigint;
      amountToInvestKobo: bigint;
      finalShares: bigint;
      hasExistingInvestment: boolean;
      narration: string;
      idempotencyKey?: string;
    }
  ) {
    const {
      userId,
      cycleId,
      pricePerShareKobo,
      amountToInvestKobo,
      finalShares,
      hasExistingInvestment,
      narration,
      idempotencyKey,
    } = params;

    await tx.wallet.update({
      where: { userId },
      data: {
        balanceKobo: { decrement: amountToInvestKobo },
        lockedBalanceKobo: { increment: amountToInvestKobo },
      },
    });

    const investment = hasExistingInvestment
      ? await tx.shareholderInvestment.update({
          where: { userId_cycleId: { userId, cycleId } },
          data: {
            sharesAllocated: finalShares,
            amountInvestedKobo: { increment: amountToInvestKobo },
          },
        })
      : await tx.shareholderInvestment.create({
          data: {
            userId,
            cycleId,
            sharesAllocated: finalShares,
            amountInvestedKobo: amountToInvestKobo,
          },
        });

    await tx.transaction.create({
      data: {
        transactionRef: generateTransactionRef(),
        userId,
        transactionType: TransactionType.SHARE_PURCHASE,
        amountKobo: amountToInvestKobo,
        transactionStatus: TransactionStatus.COMPLETED,
        narration,
        relatedEntityType: "INVESTMENT_CYCLE",
        relatedEntityId: cycleId,
      },
    });

    const result = serializeBigInts({
      investment,
      investmentId: investment.id,
      sharesAllocated: investment.sharesAllocated,
      amountInvestedKobo: investment.amountInvestedKobo,
      pricePerShareKobo,
      totalCostKobo: amountToInvestKobo,
    });

    if (idempotencyKey) {
      const jsonSafe = JSON.parse(
        JSON.stringify(result, (_key, val) =>
          typeof val === "bigint" ? val.toString() : val
        )
      ) as Prisma.InputJsonValue;

      await tx.idempotencyKey.update({
        where: { key: idempotencyKey },
        data: {
          responseCode: 200,
          responseBody: jsonSafe,
        },
      });
    }

    return result;
  }

  static async purchaseShares(
    userId: string,
    cycleId: string,
    quantity: number,
    idempotencyKey?: string
  ) {
    return await prisma.$transaction(
      async (tx) => {
        if (idempotencyKey) {
          const keyRecord = await tx.idempotencyKey.findUnique({
            where: { key: idempotencyKey },
          });

          if (keyRecord) {
            if (keyRecord.responseBody) {
              return keyRecord.responseBody; // Return cached response safely
            }
            throw new ConflictError("Transaction is currently being processed. Please wait.");
          }

          await tx.idempotencyKey.create({
            data: {
              key: idempotencyKey,
              userId,
              requestMethod: "POST",
              requestPath: `/cycles/${cycleId}/invest`,
            },
          });
        }

        const cycle = await tx.investmentCycle.findUnique({
          where: { id: cycleId },
          select: { id: true, status: true, pricePerShareKobo: true, cycleName: true },
        });

        if (!cycle) throw new NotFoundError("Cycle not found");
        if (cycle.status !== CycleStatus.OPEN_FOR_INVESTMENT) {
          throw new BadRequestError(
            `Cycle is not open for investment — status is "${cycle.status}"`
          );
        }

        const verifiedKyc = await tx.kycProfile.findFirst({
          where: {
            userId,
            isActive: true,
            kycStatus: KycStatus.VERIFIED,
          },
          select: { id: true },
        });

        if (!verifiedKyc) {
          throw new ForbiddenError("KYC verification is required before purchasing shares.");
        }

        const qty = BigInt(quantity);
        const totalCost = cycle.pricePerShareKobo * qty;
        const wallet = await tx.wallet.findUnique({ where: { userId } });

        if (!wallet) {
          throw new NotFoundError("Wallet not found. Please fund your account first.");
        }
        if (wallet.balanceKobo < totalCost) {
          throw new BadRequestError("Insufficient wallet balance for this share purchase.");
        }

        const existing = await tx.shareholderInvestment.findUnique({
          where: { userId_cycleId: { userId, cycleId } },
        });

        const finalShares = (existing?.sharesAllocated ?? 0n) + qty;

        return this.recordCycleInvestment(tx, {
          userId,
          cycleId,
          cycleName: cycle.cycleName,
          pricePerShareKobo: cycle.pricePerShareKobo,
          amountToInvestKobo: totalCost,
          finalShares,
          hasExistingInvestment: Boolean(existing),
          narration: `${quantity} share(s) in ${cycle.cycleName}`,
          idempotencyKey,
        });
      },
      { isolationLevel: "Serializable" }
    );
  }

  /**
   * Auto-invest 100% of a member's available wallet balance when a cycle transitions to ACTIVE.
   * No leftovers: all wallet.balanceKobo is invested whenever total shares in the cycle > 0
   * (either because they already hold shares in the cycle or balanceKobo >= pricePerShareKobo).
   */
  static async autoInvestForUser(
    userId: string,
    cycleId: string,
    idempotencyKey: string
  ): Promise<AutoInvestUserResult> {
    return await prisma.$transaction(
      async (tx) => {
        const keyRecord = await tx.idempotencyKey.findUnique({
          where: { key: idempotencyKey },
        });

        if (keyRecord) {
          if (keyRecord.responseBody) {
            const cached = keyRecord.responseBody as Record<string, unknown>;
            return {
              status: "INVESTED",
              cycleName: String(cached.cycleName ?? ""),
              sharesAdded: Number(cached.sharesAdded ?? 0),
              totalShares: Number(cached.sharesAllocated ?? 0),
              amountInvestedKobo: String(cached.totalCostKobo ?? "0"),
              alreadyProcessed: true,
            };
          }
          throw new ConflictError("Transaction is currently being processed. Please wait.");
        }

        const cycle = await tx.investmentCycle.findUnique({
          where: { id: cycleId },
          select: { id: true, status: true, pricePerShareKobo: true, cycleName: true },
        });

        if (!cycle) throw new NotFoundError("Cycle not found");
        if (cycle.status !== CycleStatus.ACTIVE) {
          throw new BadRequestError(
            `Auto-invest requires cycle to be ACTIVE — current status is "${cycle.status}"`
          );
        }
        if (cycle.pricePerShareKobo <= 0n) {
          throw new BadRequestError("Cycle has invalid pricePerShareKobo");
        }

        const user = await tx.user.findUnique({
          where: { id: userId },
          select: {
            status: true,
            preferences: { select: { autoReinvest: true } },
            kycProfiles: {
              where: { isActive: true, kycStatus: KycStatus.VERIFIED },
              select: { id: true },
              take: 1,
            },
          },
        });

        if (
          !user ||
          user.status !== "ACTIVE" ||
          !user.preferences?.autoReinvest ||
          user.kycProfiles.length === 0
        ) {
          return {
            status: "SKIPPED",
            reason: "INELIGIBLE",
            cycleName: cycle.cycleName,
            sharesAdded: 0,
            totalShares: 0,
            amountInvestedKobo: "0",
          };
        }

        const wallet = await tx.wallet.findUnique({ where: { userId } });
        if (!wallet || wallet.balanceKobo <= 0n) {
          return {
            status: "SKIPPED",
            reason: "ZERO_BALANCE",
            cycleName: cycle.cycleName,
            sharesAdded: 0,
            totalShares: 0,
            amountInvestedKobo: "0",
          };
        }

        const existing = await tx.shareholderInvestment.findUnique({
          where: { userId_cycleId: { userId, cycleId } },
        });

        const amountToInvestKobo = wallet.balanceKobo;
        const existingAmount = existing?.amountInvestedKobo ?? 0n;
        const existingShares = existing?.sharesAllocated ?? 0n;
        const newTotalAmount = existingAmount + amountToInvestKobo;
        const computedTotalShares = newTotalAmount / cycle.pricePerShareKobo;
        const finalShares =
          computedTotalShares > existingShares ? computedTotalShares : existingShares;

        if (finalShares <= 0n) {
          return {
            status: "SKIPPED",
            reason: "BELOW_ONE_SHARE",
            cycleName: cycle.cycleName,
            sharesAdded: 0,
            totalShares: 0,
            amountInvestedKobo: "0",
          };
        }

        const sharesAdded = finalShares - existingShares;

        await tx.idempotencyKey.create({
          data: {
            key: idempotencyKey,
            userId,
            requestMethod: "JOB",
            requestPath: `/jobs/auto-invest/${cycleId}`,
          },
        });

        const recordResult = await this.recordCycleInvestment(tx, {
          userId,
          cycleId,
          cycleName: cycle.cycleName,
          pricePerShareKobo: cycle.pricePerShareKobo,
          amountToInvestKobo,
          finalShares,
          hasExistingInvestment: Boolean(existing),
          narration: `Auto-invest in ${cycle.cycleName} (${sharesAdded} new share(s), ${finalShares} total share(s))`,
        });

        const responsePayload = {
          ...recordResult,
          cycleName: cycle.cycleName,
          sharesAdded: Number(sharesAdded),
        };

        const jsonSafe = JSON.parse(
          JSON.stringify(responsePayload, (_key, val) =>
            typeof val === "bigint" ? val.toString() : val
          )
        ) as Prisma.InputJsonValue;

        await tx.idempotencyKey.update({
          where: { key: idempotencyKey },
          data: {
            responseCode: 200,
            responseBody: jsonSafe,
          },
        });

        return {
          status: "INVESTED",
          cycleName: cycle.cycleName,
          sharesAdded: Number(sharesAdded),
          totalShares: Number(finalShares),
          amountInvestedKobo: amountToInvestKobo.toString(),
          alreadyProcessed: false,
        };
      },
      { isolationLevel: "Serializable" }
    );
  }

  // ── QUERIES ───────────────────────────────────────────────────────────────

  static async listCycles(page = 1, limit = 10, status?: CycleStatus, search?: string) {
    const skip = (page - 1) * limit;
    const trimmedSearch = search?.trim();
    const where: any = {};
    if (status) {
      where.status = status;
    }
    if (trimmedSearch) {
      where.OR = [
        { cycleName: { contains: trimmedSearch, mode: "insensitive" } },
        { description: { contains: trimmedSearch, mode: "insensitive" } },
      ];
    }
    const [cycles, total] = await prisma.$transaction([
      prisma.investmentCycle.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          cycleName: true,
          status: true,
          pricePerShareKobo: true,
          fundingOpensAt: true,
          fundingClosesAt: true,
          activeStartsAt: true,
          activeEndsAt: true,
          description: true,
          totalProfitRealizedKobo: true,
          investorProfitPoolKobo: true,
          orgProfitShareKobo: true,
          profitDistributionStatus: true,
          createdAt: true,
          _count: { select: { investments: true, businessVentures: true } },
          investments: { select: { amountInvestedKobo: true, sharesAllocated: true } },
        },
      }),
      prisma.investmentCycle.count({ where }),
    ]);

    const mapped = cycles.map((c) => {
      const totalInvestedKobo = c.investments?.reduce(
        (sum, inv) => sum + (inv.amountInvestedKobo ?? 0n),
        0n
      ) ?? 0n;
      const totalSharesAllocated = c.investments?.reduce(
        (sum, inv) => sum + BigInt(inv.sharesAllocated ?? 0),
        0n
      ) ?? 0n;
      const { investments, ...rest } = c;
      return {
        ...rest,
        totalInvestedKobo,
        totalSharesAllocated,
      };
    });

    const serialized = serializeBigInts(mapped);
    return {
      cycles: serialized,
      data: serialized,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  static async getCycleById(cycleId: string, userRole?: string) {
    const isAdmin = userRole === "ADMIN";
    const cycle = await prisma.investmentCycle.findUnique({
      where: { id: cycleId },
      include: {
        ...(isAdmin
          ? {
              investments: {
                include: {
                  user: {
                    select: {
                      id: true,
                      firstName: true,
                      lastName: true,
                      email: true,
                      phoneNumber: true,
                      role: true,
                    },
                  },
                },
                orderBy: { createdAt: "desc" },
              },
              organizationalLedgers: {
                include: {
                  recordedBy: {
                    select: { id: true, firstName: true, lastName: true },
                  },
                },
                orderBy: { date: "desc" },
              },
            }
          : {}),
        businessVentures: {
          include: {
            managedBy: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        _count: {
          select: { investments: true, businessVentures: true },
        },
      },
    });
    if (!cycle) throw new NotFoundError("Cycle not found");
    const investmentSummary = await prisma.shareholderInvestment.aggregate({
      where: { cycleId },
      _sum: {
        amountInvestedKobo: true,
        sharesAllocated: true,
      },
    });
    const rawInvestments = (cycle as typeof cycle & {
      investments?: Array<Record<string, unknown> & { user?: InvestmentUserRaw }>;
    }).investments;

    const maskedInvestments = Array.isArray(rawInvestments)
      ? rawInvestments.map(maskInvestmentUser)
      : undefined;

    return serializeBigInts({
      ...cycle,
      totalInvestedKobo: investmentSummary._sum.amountInvestedKobo ?? 0n,
      totalSharesAllocated: BigInt(investmentSummary._sum.sharesAllocated ?? 0),
      ...(maskedInvestments ? { investments: maskedInvestments } : {}),
      businessVentures: cycle.businessVentures.map((v) => ({
        ...v,
        agreementReceiptUrl: signCloudinaryAssetUrl(v.agreementReceiptUrl),
      })),
    });
  }

  static async getMemberPosition(userId: string, cycleId: string) {
    const [investment, cycle] = await prisma.$transaction([
      prisma.shareholderInvestment.findUnique({
        where: { userId_cycleId: { userId, cycleId } },
      }),
      prisma.investmentCycle.findUnique({
        where: { id: cycleId },
        select: { pricePerShareKobo: true, cycleName: true, status: true },
      }),
    ]);
    if (!cycle) throw new NotFoundError("Cycle not found");
    return serializeBigInts({
      investment: investment ?? null,
      invested: investment ?? null,
      cycle,
    });
  }

  static async getMemberInvestmentHistory(userId: string) {
    const investments = await prisma.shareholderInvestment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        cycle: {
          select: {
            id: true,
            cycleName: true,
            status: true,
            pricePerShareKobo: true,
            fundingOpensAt: true,
            fundingClosesAt: true,
            activeStartsAt: true,
            activeEndsAt: true,
            profitDistributionStatus: true,
          },
        },
      },
    });
    return serializeBigInts(investments);
  }

  static async getCycleInvestments(cycleId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [investments, total, aggregate] = await prisma.$transaction([
      prisma.shareholderInvestment.findMany({
        where: { cycleId },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNumber: true,
              role: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.shareholderInvestment.count({ where: { cycleId } }),
      prisma.shareholderInvestment.aggregate({
        where: { cycleId },
        _sum: { amountInvestedKobo: true, sharesAllocated: true },
      }),
    ]);

    return serializeBigInts({
      investments: investments.map(maskInvestmentUser),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalInvestedKobo: aggregate._sum.amountInvestedKobo ?? 0n,
      totalSharesAllocated: aggregate._sum.sharesAllocated ?? 0n,
    });
  }
}