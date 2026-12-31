import {
  AccountStatus,
  ClaimStatus,
  CycleStatus,
  DisbursementStatus,
  KycStatus,
  LedgerEntryType,
  ManualDepositStatus,
  TransactionStatus,
  TransactionType,
  UserRole,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { NotFoundError } from "../../utils/errors";
import { serializeBigInts } from "../shared/serializer";
import WalletService from "../wallet/wallet.service";
import type { AnalyticsQuery } from "./dashboard.validation";

export interface MemberDashboardDto {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    kycStatus: KycStatus;
    autoReinvest: boolean;
    autoWithdrawProfit: boolean;
  };
  wallet: {
    balanceKobo: string;
    lockedBalanceKobo: string;
    activeCycleLockedKobo: string;
    pendingWithdrawalKobo: string;
  };
  portfolio: {
    totalActiveInvestedKobo: string;
    totalActiveShares: string;
    activeCycleCount: number;
    totalProfitEarnedKobo: string;
    totalCyclesParticipated: number;
  };
  openCycle: {
    id: string;
    cycleName: string;
    description: string | null;
    pricePerShareKobo: string;
    fundingOpensAt: string | null;
    fundingClosesAt: string | null;
    investorCount: number;
    totalRaisedKobo: string;
    userShares: string;
    userInvestedKobo: string;
  } | null;
  activeInvestments: Array<{
    id: string;
    cycleId: string;
    cycleName: string;
    cycleStatus: CycleStatus;
    sharesAllocated: string;
    amountInvestedKobo: string;
    profitEarnedKobo: string;
    pricePerShareKobo: string;
  }>;
  pendingWithdrawalsCount: number;
  unreadNotificationsCount: number;
  recentTransactions: Array<{
    id: string;
    transactionRef: string;
    transactionType: string;
    amountKobo: string;
    transactionStatus: string;
    narration: string | null;
    createdAt: string;
  }>;
}

const NON_COMPLETED_CYCLE_STATUSES: CycleStatus[] = [
  CycleStatus.OPEN_FOR_INVESTMENT,
  CycleStatus.ACTIVE,
  CycleStatus.CLOSING,
];

function getRangeStartDate(range: AnalyticsQuery["range"]): Date | null {
  const now = new Date();
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  if (range === "90d") {
    return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  }
  if (range === "12m") {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  }
  return null;
}

function getBucketKey(date: Date, useDailyBuckets: boolean): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  if (useDailyBuckets) {
    const day = String(date.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return `${year}-${month}`;
}

function formatBucketLabel(bucketKey: string, useDailyBuckets: boolean): string {
  if (useDailyBuckets) {
    const [y, m, d] = bucketKey.split("-").map(Number);
    return new Intl.DateTimeFormat("en-NG", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, d)));
  }
  const [y, m] = bucketKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function koboToChartNaira(kobo: bigint): number {
  return Number(kobo) / 100;
}

function computeCycleProgress(startDate: Date, endDate: Date, status: CycleStatus): {
  daysRemaining: number;
  progress: number;
} {
  if (status === CycleStatus.COMPLETED) {
    return { daysRemaining: 0, progress: 100 };
  }
  const now = Date.now();
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  if (endMs <= startMs) {
    return { daysRemaining: 0, progress: status === CycleStatus.ACTIVE ? 50 : 0 };
  }
  const totalMs = endMs - startMs;
  const elapsedMs = Math.max(0, Math.min(now - startMs, totalMs));
  const remainingMs = Math.max(0, endMs - now);
  return {
    daysRemaining: Math.ceil(remainingMs / (1000 * 60 * 60 * 24)),
    progress: Math.round((elapsedMs / totalMs) * 100),
  };
}

export default class DashboardService {
  static async getMemberDashboard(userId: string): Promise<MemberDashboardDto> {
    const [
      user,
      walletSummary,
      investments,
      openCycles,
      pendingStandardWithdrawals,
      pendingEmergencyWithdrawals,
      unreadNotificationsCount,
      recentTransactions,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          kycProfiles: {
            where: { isActive: true },
            select: { kycStatus: true },
            take: 1,
          },
          preferences: {
            select: { autoReinvest: true, autoWithdrawProfit: true },
          },
        },
      }),
      WalletService.getWalletSummary(userId),
      prisma.shareholderInvestment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: {
          cycle: {
            select: {
              id: true,
              cycleName: true,
              status: true,
              pricePerShareKobo: true,
            },
          },
        },
      }),
      prisma.investmentCycle.findMany({
        where: { status: CycleStatus.OPEN_FOR_INVESTMENT },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          investments: {
            select: {
              userId: true,
              sharesAllocated: true,
              amountInvestedKobo: true,
            },
          },
        },
      }),
      prisma.disbursementRequest.count({
        where: { userId, status: DisbursementStatus.PENDING },
      }),
      prisma.emergencyDisbursementRequest.count({
        where: { userId, status: DisbursementStatus.PENDING },
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          transactionRef: true,
          transactionType: true,
          amountKobo: true,
          transactionStatus: true,
          narration: true,
          createdAt: true,
        },
      }),
    ]);

    if (!user) {
      throw new NotFoundError("User not found");
    }

    let totalActiveInvestedKobo = 0n;
    let totalActiveShares = 0n;
    let totalProfitEarnedKobo = 0n;
    let activeCycleCount = 0;

    const activeInvestments: MemberDashboardDto["activeInvestments"] = [];

    for (const inv of investments) {
      totalProfitEarnedKobo += inv.profitEarnedKobo;
      if (NON_COMPLETED_CYCLE_STATUSES.includes(inv.cycle.status)) {
        totalActiveInvestedKobo += inv.amountInvestedKobo;
        totalActiveShares += inv.sharesAllocated;
        activeCycleCount += 1;
        if (activeInvestments.length < 5) {
          activeInvestments.push({
            id: inv.id,
            cycleId: inv.cycleId,
            cycleName: inv.cycle.cycleName,
            cycleStatus: inv.cycle.status,
            sharesAllocated: inv.sharesAllocated.toString(),
            amountInvestedKobo: inv.amountInvestedKobo.toString(),
            profitEarnedKobo: inv.profitEarnedKobo.toString(),
            pricePerShareKobo: inv.cycle.pricePerShareKobo.toString(),
          });
        }
      }
    }

    const latestOpenCycle = openCycles[0] ?? null;
    let openCycleDto: MemberDashboardDto["openCycle"] = null;

    if (latestOpenCycle) {
      let totalRaisedKobo = 0n;
      let userShares = 0n;
      let userInvestedKobo = 0n;

      for (const inv of latestOpenCycle.investments) {
        totalRaisedKobo += inv.amountInvestedKobo;
        if (inv.userId === userId) {
          userShares += inv.sharesAllocated;
          userInvestedKobo += inv.amountInvestedKobo;
        }
      }

      openCycleDto = {
        id: latestOpenCycle.id,
        cycleName: latestOpenCycle.cycleName,
        description: latestOpenCycle.description,
        pricePerShareKobo: latestOpenCycle.pricePerShareKobo.toString(),
        fundingOpensAt: latestOpenCycle.fundingOpensAt?.toISOString() ?? null,
        fundingClosesAt: latestOpenCycle.fundingClosesAt?.toISOString() ?? null,
        investorCount: latestOpenCycle.investments.length,
        totalRaisedKobo: totalRaisedKobo.toString(),
        userShares: userShares.toString(),
        userInvestedKobo: userInvestedKobo.toString(),
      };
    }

    return serializeBigInts({
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        kycStatus: user.kycProfiles[0]?.kycStatus ?? KycStatus.NOT_SUBMITTED,
        autoReinvest: user.preferences?.autoReinvest ?? false,
        autoWithdrawProfit: user.preferences?.autoWithdrawProfit ?? false,
      },
      wallet: {
        balanceKobo: walletSummary.balanceKobo.toString(),
        lockedBalanceKobo: walletSummary.lockedBalanceKobo.toString(),
        activeCycleLockedKobo: walletSummary.activeCycleLockedKobo.toString(),
        pendingWithdrawalKobo: walletSummary.pendingWithdrawalKobo.toString(),
      },
      portfolio: {
        totalActiveInvestedKobo: totalActiveInvestedKobo.toString(),
        totalActiveShares: totalActiveShares.toString(),
        activeCycleCount,
        totalProfitEarnedKobo: totalProfitEarnedKobo.toString(),
        totalCyclesParticipated: investments.length,
      },
      openCycle: openCycleDto,
      activeInvestments,
      pendingWithdrawalsCount:
        pendingStandardWithdrawals + pendingEmergencyWithdrawals,
      unreadNotificationsCount,
      recentTransactions: recentTransactions.map((tx) => ({
        id: tx.id,
        transactionRef: tx.transactionRef,
        transactionType: tx.transactionType,
        amountKobo: tx.amountKobo.toString(),
        transactionStatus: tx.transactionStatus,
        narration: tx.narration,
        createdAt: tx.createdAt.toISOString(),
      })),
    });
  }

  static async getAdminKpi() {
    const [
      walletAgg,
      profitAgg,
      activeInvestorGroups,
      pendingStandardWithdrawals,
      pendingEmergencyWithdrawals,
    ] = await Promise.all([
      prisma.wallet.aggregate({
        _sum: {
          balanceKobo: true,
          lockedBalanceKobo: true,
        },
      }),
      prisma.profitDistribution.aggregate({
        _sum: {
          totalProfitKobo: true,
        },
      }),
      prisma.shareholderInvestment.groupBy({
        by: ["userId"],
        where: {
          cycle: {
            status: { in: NON_COMPLETED_CYCLE_STATUSES },
          },
        },
      }),
      prisma.disbursementRequest.count({
        where: { status: DisbursementStatus.PENDING },
      }),
      prisma.emergencyDisbursementRequest.count({
        where: { status: DisbursementStatus.PENDING },
      }),
    ]);

    const totalCapitalUnderManagement =
      (walletAgg._sum.balanceKobo ?? 0n) +
      (walletAgg._sum.lockedBalanceKobo ?? 0n);

    const totalProfitDistributed = profitAgg._sum.totalProfitKobo ?? 0n;

    return {
      totalCapitalUnderManagement: totalCapitalUnderManagement.toString(),
      totalProfitDistributed: totalProfitDistributed.toString(),
      activeInvestors: activeInvestorGroups.length,
      pendingWithdrawals:
        pendingStandardWithdrawals + pendingEmergencyWithdrawals,
    };
  }

  static async getAdminCurrentCycle() {
    const priorityStatuses: CycleStatus[] = [
      CycleStatus.ACTIVE,
      CycleStatus.OPEN_FOR_INVESTMENT,
      CycleStatus.CLOSING,
    ];

    let cycle = await prisma.investmentCycle.findFirst({
      where: { status: { in: priorityStatuses } },
      orderBy: { createdAt: "desc" },
      include: {
        investments: {
          select: {
            amountInvestedKobo: true,
          },
        },
      },
    });

    if (!cycle) {
      cycle = await prisma.investmentCycle.findFirst({
        orderBy: { createdAt: "desc" },
        include: {
          investments: {
            select: {
              amountInvestedKobo: true,
            },
          },
        },
      });
    }

    if (!cycle) {
      return null;
    }

    const capitalRaisedKobo = cycle.investments.reduce(
      (sum, inv) => sum + inv.amountInvestedKobo,
      0n
    );

    const startDate =
      cycle.activeStartsAt ?? cycle.fundingOpensAt ?? cycle.createdAt;
    const endDate =
      cycle.activeEndsAt ?? cycle.fundingClosesAt ?? cycle.createdAt;

    const { daysRemaining, progress } = computeCycleProgress(
      startDate,
      endDate,
      cycle.status
    );

    return {
      id: cycle.id,
      cycleName: cycle.cycleName,
      status: cycle.status,
      capitalTargetKobo: capitalRaisedKobo.toString(),
      capitalRaisedKobo: capitalRaisedKobo.toString(),
      investorCount: cycle.investments.length,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      daysRemaining,
      progress,
    };
  }

  static async getAdminRecentActivities(limit: number) {
    const [recentUsers, recentInvestments, recentWithdrawals, recentKycApprovals] =
      await Promise.all([
        prisma.user.findMany({
          orderBy: { createdAt: "desc" },
          take: limit,
          select: {
            id: true,
            firstName: true,
            lastName: true,
            createdAt: true,
          },
        }),
        prisma.shareholderInvestment.findMany({
          orderBy: { createdAt: "desc" },
          take: limit,
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true },
            },
            cycle: {
              select: { cycleName: true },
            },
          },
        }),
        prisma.disbursementRequest.findMany({
          orderBy: { requestedAt: "desc" },
          take: limit,
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        }),
        prisma.kycAuditLog.findMany({
          where: { action: "APPROVE", kycId: { not: null } },
          orderBy: { createdAt: "desc" },
          take: limit,
          include: {
            kyc: {
              include: {
                user: {
                  select: { id: true, firstName: true, lastName: true },
                },
              },
            },
          },
        }),
      ]);

    const combined = [
      ...recentUsers.map((u) => {
        const userName = `${u.firstName} ${u.lastName}`.trim();
        return {
          id: `reg-${u.id}`,
          type: "registration" as const,
          userId: u.id,
          userName,
          description: `${userName} registered a new account`,
          timestamp: u.createdAt.toISOString(),
        };
      }),
      ...recentInvestments.map((inv) => {
        const userName = `${inv.user.firstName} ${inv.user.lastName}`.trim();
        return {
          id: `inv-${inv.id}`,
          type: "investment" as const,
          userId: inv.user.id,
          userName,
          description: `${userName} purchased ${inv.sharesAllocated.toString()} shares in ${inv.cycle.cycleName}`,
          amountKobo: inv.amountInvestedKobo.toString(),
          timestamp: inv.createdAt.toISOString(),
        };
      }),
      ...recentWithdrawals.map((w) => {
        const userName = `${w.user.firstName} ${w.user.lastName}`.trim();
        return {
          id: `wdr-${w.id}`,
          type: "withdrawal" as const,
          userId: w.user.id,
          userName,
          description: `${userName} requested a ${w.disbursementType.toLowerCase().replace(/_/g, " ")} disbursement`,
          amountKobo: w.amountKobo.toString(),
          timestamp: w.requestedAt.toISOString(),
        };
      }),
      ...recentKycApprovals
        .filter((log) => log.kyc?.user)
        .map((log) => {
          const user = log.kyc!.user;
          const userName = `${user.firstName} ${user.lastName}`.trim();
          return {
            id: `kyc-${log.id}`,
            type: "kyc_approved" as const,
            userId: user.id,
            userName,
            description: `${userName}'s KYC verification was approved`,
            timestamp: log.createdAt.toISOString(),
          };
        }),
    ];

    combined.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return combined.slice(0, limit);
  }

  static async getAdminPendingTasks() {
    const [
      pendingStandardWithdrawals,
      pendingEmergencyWithdrawals,
      pendingKycCount,
      pendingDistributionsCount,
    ] = await Promise.all([
      prisma.disbursementRequest.count({
        where: { status: DisbursementStatus.PENDING },
      }),
      prisma.emergencyDisbursementRequest.count({
        where: { status: DisbursementStatus.PENDING },
      }),
      prisma.kycProfile.count({
        where: { kycStatus: KycStatus.PENDING_REVIEW, isActive: true },
      }),
      prisma.investmentCycle.count({
        where: {
          status: CycleStatus.CLOSING,
          profitDistributionStatus: "PENDING",
        },
      }),
    ]);

    return {
      pendingWithdrawalsCount:
        pendingStandardWithdrawals + pendingEmergencyWithdrawals,
      pendingKycCount,
      pendingLedgerEntriesCount: pendingDistributionsCount,
    };
  }

  static async getAdminWalletSnapshot() {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [walletAgg, recentTransactionsCount] = await Promise.all([
      prisma.wallet.aggregate({
        _sum: {
          balanceKobo: true,
          lockedBalanceKobo: true,
        },
      }),
      prisma.transaction.count({
        where: {
          createdAt: { gte: sevenDaysAgo },
        },
      }),
    ]);

    return {
      totalBalanceKobo: (walletAgg._sum.balanceKobo ?? 0n).toString(),
      totalLockedKobo: (walletAgg._sum.lockedBalanceKobo ?? 0n).toString(),
      recentTransactionsCount,
    };
  }

  static async getPlatformAnalytics(query: AnalyticsQuery) {
    const { range, cycleId } = query;
    const rangeStart = getRangeStartDate(range);
    const useDailyBuckets = range === "30d";

    const [
      walletAgg,
      usersGrouped,
      kycGrouped,
      distinctInvestors,
      cycles,
      transactions,
      ledgerEntries,
      latestLedgerEntry,
      standardWithdrawalsGrouped,
      emergencyWithdrawalsGrouped,
      manualDepositsGrouped,
      claimsGrouped,
    ] = await Promise.all([
      prisma.wallet.aggregate({
        _sum: {
          balanceKobo: true,
          lockedBalanceKobo: true,
        },
      }),
      prisma.user.groupBy({
        by: ["role", "status", "isEmailVerified"],
        _count: { _all: true },
      }),
      prisma.kycProfile.groupBy({
        where: { isActive: true },
        by: ["kycStatus"],
        _count: { _all: true },
      }),
      prisma.shareholderInvestment.groupBy({
        by: ["userId"],
        ...(cycleId ? { where: { cycleId } } : {}),
      }),
      prisma.investmentCycle.findMany({
        orderBy: { createdAt: "asc" },
        include: {
          investments: {
            select: {
              amountInvestedKobo: true,
              sharesAllocated: true,
              profitEarnedKobo: true,
            },
          },
          businessVentures: {
            select: {
              id: true,
              companyName: true,
              status: true,
              allocatedAmountKobo: true,
              expectedProfitKobo: true,
              profitRealizedKobo: true,
            },
          },
          profitDistribution: {
            select: {
              totalProfitKobo: true,
              investorProfitPoolKobo: true,
              orgProfitShareKobo: true,
            },
          },
        },
      }),
      prisma.transaction.findMany({
        where: {
          transactionStatus: TransactionStatus.COMPLETED,
          ...(rangeStart ? { createdAt: { gte: rangeStart } } : {}),
        },
        select: {
          transactionType: true,
          amountKobo: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.organizationalLedger.findMany({
        where: {
          ...(rangeStart ? { date: { gte: rangeStart } } : {}),
          ...(cycleId ? { relatedCycleId: cycleId } : {}),
        },
        select: {
          entryType: true,
          amountKobo: true,
          runningBalanceKobo: true,
          date: true,
        },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
      prisma.organizationalLedger.findFirst({
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        select: { runningBalanceKobo: true },
      }),
      prisma.disbursementRequest.groupBy({
        where: {
          ...(cycleId ? { relatedCycleId: cycleId } : {}),
          ...(rangeStart ? { requestedAt: { gte: rangeStart } } : {}),
        },
        by: ["status"],
        _count: { _all: true },
        _sum: { amountKobo: true },
      }),
      prisma.emergencyDisbursementRequest.groupBy({
        where: {
          ...(rangeStart ? { requestedAt: { gte: rangeStart } } : {}),
        },
        by: ["status"],
        _count: { _all: true },
        _sum: { amountKobo: true },
      }),
      prisma.manualDepositRequest.groupBy({
        where: {
          ...(rangeStart ? { createdAt: { gte: rangeStart } } : {}),
        },
        by: ["status"],
        _count: { _all: true },
        _sum: { amountKobo: true },
      }),
      prisma.deceasedUserClaim.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    // 1. Wallet liquidity
    const spendableWalletKobo = walletAgg._sum.balanceKobo ?? 0n;
    const lockedWalletKobo = walletAgg._sum.lockedBalanceKobo ?? 0n;
    const totalAumKobo = spendableWalletKobo + lockedWalletKobo;

    // 2. Users & KYC Funnel
    let totalUsers = 0;
    let emailVerifiedUsers = 0;
    let activeUsers = 0;
    let suspendedUsers = 0;
    let deceasedUsers = 0;
    const roleCounts: Record<UserRole, number> = {
      ADMIN: 0,
      COMMITTEE: 0,
      MEMBER: 0,
    };

    for (const row of usersGrouped) {
      const count = row._count._all;
      totalUsers += count;
      if (row.isEmailVerified) emailVerifiedUsers += count;
      if (row.status === AccountStatus.ACTIVE) activeUsers += count;
      else if (row.status === AccountStatus.SUSPENDED) suspendedUsers += count;
      else if (row.status === AccountStatus.DECEASED) deceasedUsers += count;
      roleCounts[row.role] += count;
    }

    const kycCounts: Record<KycStatus, number> = {
      NOT_SUBMITTED: 0,
      PENDING_REVIEW: 0,
      VERIFIED: 0,
      REJECTED: 0,
    };
    let kycSubmittedProfiles = 0;
    for (const row of kycGrouped) {
      kycCounts[row.kycStatus] = row._count._all;
      if (row.kycStatus !== KycStatus.NOT_SUBMITTED) {
        kycSubmittedProfiles += row._count._all;
      }
    }
    const kycNotSubmittedCount = Math.max(
      0,
      totalUsers - kycSubmittedProfiles
    );
    kycCounts.NOT_SUBMITTED = kycNotSubmittedCount;

    // 3. Cycles & Ventures
    const filteredCycles = cycleId
      ? cycles.filter((c) => c.id === cycleId)
      : cycles;

    let totalCapitalInvestedKobo = 0n;
    let totalProfitDistributedKobo = 0n;
    let totalInvestorProfitKobo = 0n;
    let totalOrgProfitKobo = 0n;
    let totalVentureAllocatedKobo = 0n;
    let totalVentureExpectedProfitKobo = 0n;
    let totalVentureRealizedProfitKobo = 0n;

    const cyclePerformance = filteredCycles.map((cycle) => {
      const raisedKobo = cycle.investments.reduce(
        (sum, inv) => sum + inv.amountInvestedKobo,
        0n
      );
      const sharesAllocated = cycle.investments.reduce(
        (sum, inv) => sum + inv.sharesAllocated,
        0n
      );
      const allocatedKobo = cycle.businessVentures.reduce(
        (sum, v) => sum + v.allocatedAmountKobo,
        0n
      );
      const expectedProfitKobo = cycle.businessVentures.reduce(
        (sum, v) => sum + v.expectedProfitKobo,
        0n
      );
      const ventureRealizedKobo = cycle.businessVentures.reduce(
        (sum, v) => sum + v.profitRealizedKobo,
        0n
      );

      const realizedProfitKobo =
        cycle.profitDistribution?.totalProfitKobo ??
        (cycle.totalProfitRealizedKobo > 0n
          ? cycle.totalProfitRealizedKobo
          : ventureRealizedKobo);
      const investorPoolKobo =
        cycle.profitDistribution?.investorProfitPoolKobo ??
        cycle.investorProfitPoolKobo;
      const orgShareKobo =
        cycle.profitDistribution?.orgProfitShareKobo ??
        cycle.orgProfitShareKobo;

      totalCapitalInvestedKobo += raisedKobo;
      totalProfitDistributedKobo += realizedProfitKobo;
      totalInvestorProfitKobo += investorPoolKobo;
      totalOrgProfitKobo += orgShareKobo;
      totalVentureAllocatedKobo += allocatedKobo;
      totalVentureExpectedProfitKobo += expectedProfitKobo;
      totalVentureRealizedProfitKobo += ventureRealizedKobo;

      return {
        id: cycle.id,
        cycleName: cycle.cycleName,
        status: cycle.status,
        investorCount: cycle.investments.length,
        ventureCount: cycle.businessVentures.length,
        sharesAllocated: sharesAllocated.toString(),
        capitalRaisedKobo: raisedKobo.toString(),
        capitalRaisedNaira: koboToChartNaira(raisedKobo),
        ventureAllocatedKobo: allocatedKobo.toString(),
        ventureAllocatedNaira: koboToChartNaira(allocatedKobo),
        expectedProfitKobo: expectedProfitKobo.toString(),
        expectedProfitNaira: koboToChartNaira(expectedProfitKobo),
        realizedProfitKobo: realizedProfitKobo.toString(),
        realizedProfitNaira: koboToChartNaira(realizedProfitKobo),
        investorPoolKobo: investorPoolKobo.toString(),
        investorPoolNaira: koboToChartNaira(investorPoolKobo),
        orgShareKobo: orgShareKobo.toString(),
        orgShareNaira: koboToChartNaira(orgShareKobo),
      };
    });

    const venturesReport = filteredCycles.flatMap((cycle) =>
      cycle.businessVentures.map((v) => {
        const roiPct =
          v.allocatedAmountKobo > 0n
            ? Number((v.profitRealizedKobo * 10000n) / v.allocatedAmountKobo) / 100
            : 0;
        return {
          id: v.id,
          cycleId: cycle.id,
          cycleName: cycle.cycleName,
          companyName: v.companyName,
          status: v.status,
          allocatedAmountKobo: v.allocatedAmountKobo.toString(),
          expectedProfitKobo: v.expectedProfitKobo.toString(),
          profitRealizedKobo: v.profitRealizedKobo.toString(),
          roiPercentage: roiPct,
        };
      })
    );

    // 4. Cashflow Time-Series
    const cashflowBuckets = new Map<
      string,
      {
        depositsKobo: bigint;
        investmentsKobo: bigint;
        profitsKobo: bigint;
        withdrawalsKobo: bigint;
      }
    >();

    let totalDepositsKobo = 0n;
    let totalPayoutsKobo = 0n;

    for (const tx of transactions) {
      const key = getBucketKey(tx.createdAt, useDailyBuckets);
      const current = cashflowBuckets.get(key) ?? {
        depositsKobo: 0n,
        investmentsKobo: 0n,
        profitsKobo: 0n,
        withdrawalsKobo: 0n,
      };

      if (tx.transactionType === TransactionType.DEPOSIT) {
        current.depositsKobo += tx.amountKobo;
        totalDepositsKobo += tx.amountKobo;
      } else if (tx.transactionType === TransactionType.SHARE_PURCHASE) {
        current.investmentsKobo += tx.amountKobo;
      } else if (tx.transactionType === TransactionType.PROFIT_DISTRIBUTION) {
        current.profitsKobo += tx.amountKobo;
      } else if (
        tx.transactionType === TransactionType.WITHDRAWAL ||
        tx.transactionType === TransactionType.EMERGENCY_WITHDRAWAL
      ) {
        current.withdrawalsKobo += tx.amountKobo;
        totalPayoutsKobo += tx.amountKobo;
      }

      cashflowBuckets.set(key, current);
    }

    const cashflowSeries = Array.from(cashflowBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, vals]) => ({
        bucketKey,
        label: formatBucketLabel(bucketKey, useDailyBuckets),
        depositsKobo: vals.depositsKobo.toString(),
        depositsNaira: koboToChartNaira(vals.depositsKobo),
        investmentsKobo: vals.investmentsKobo.toString(),
        investmentsNaira: koboToChartNaira(vals.investmentsKobo),
        profitsKobo: vals.profitsKobo.toString(),
        profitsNaira: koboToChartNaira(vals.profitsKobo),
        withdrawalsKobo: vals.withdrawalsKobo.toString(),
        withdrawalsNaira: koboToChartNaira(vals.withdrawalsKobo),
      }));

    // 5. Organizational Ledger Time-Series
    const ledgerBuckets = new Map<
      string,
      {
        incomeKobo: bigint;
        expenseKobo: bigint;
        closingBalanceKobo: bigint;
      }
    >();

    let ledgerIncomeKobo = 0n;
    let ledgerExpenseKobo = 0n;

    for (const entry of ledgerEntries) {
      const key = getBucketKey(entry.date, useDailyBuckets);
      const current = ledgerBuckets.get(key) ?? {
        incomeKobo: 0n,
        expenseKobo: 0n,
        closingBalanceKobo: entry.runningBalanceKobo,
      };

      if (entry.entryType === LedgerEntryType.INCOME) {
        current.incomeKobo += entry.amountKobo;
        ledgerIncomeKobo += entry.amountKobo;
      } else {
        current.expenseKobo += entry.amountKobo;
        ledgerExpenseKobo += entry.amountKobo;
      }
      current.closingBalanceKobo = entry.runningBalanceKobo;

      ledgerBuckets.set(key, current);
    }

    const ledgerSeries = Array.from(ledgerBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, vals]) => ({
        bucketKey,
        label: formatBucketLabel(bucketKey, useDailyBuckets),
        incomeKobo: vals.incomeKobo.toString(),
        incomeNaira: koboToChartNaira(vals.incomeKobo),
        expenseKobo: vals.expenseKobo.toString(),
        expenseNaira: koboToChartNaira(vals.expenseKobo),
        closingBalanceKobo: vals.closingBalanceKobo.toString(),
        closingBalanceNaira: koboToChartNaira(vals.closingBalanceKobo),
      }));

    const netLedgerBalanceKobo =
      latestLedgerEntry?.runningBalanceKobo ??
      ledgerIncomeKobo - ledgerExpenseKobo;

    // 6. Operations & Compliance Pipelines
    const makeStatusPipeline = () => ({
      PENDING: { count: 0, amountKobo: 0n },
      APPROVED: { count: 0, amountKobo: 0n },
      PROCESSED: { count: 0, amountKobo: 0n },
      REJECTED: { count: 0, amountKobo: 0n },
    });

    const withdrawalsPipeline = makeStatusPipeline();
    for (const row of [
      ...standardWithdrawalsGrouped,
      ...emergencyWithdrawalsGrouped,
    ]) {
      const amt = row._sum.amountKobo ?? 0n;
      const count = row._count._all;
      if (row.status === DisbursementStatus.PENDING) {
        withdrawalsPipeline.PENDING.count += count;
        withdrawalsPipeline.PENDING.amountKobo += amt;
      } else if (row.status === DisbursementStatus.APPROVED) {
        withdrawalsPipeline.APPROVED.count += count;
        withdrawalsPipeline.APPROVED.amountKobo += amt;
      } else if (
        row.status === DisbursementStatus.TRANSFERRED ||
        row.status === DisbursementStatus.COMPLETED
      ) {
        withdrawalsPipeline.PROCESSED.count += count;
        withdrawalsPipeline.PROCESSED.amountKobo += amt;
      } else if (row.status === DisbursementStatus.REJECTED) {
        withdrawalsPipeline.REJECTED.count += count;
        withdrawalsPipeline.REJECTED.amountKobo += amt;
      }
    }

    const depositsPipeline = {
      PENDING: { count: 0, amountKobo: 0n },
      APPROVED: { count: 0, amountKobo: 0n },
      REJECTED: { count: 0, amountKobo: 0n },
    };

    for (const row of manualDepositsGrouped) {
      const amt = row._sum.amountKobo ?? 0n;
      if (row.status === ManualDepositStatus.PENDING) {
        depositsPipeline.PENDING.count += row._count._all;
        depositsPipeline.PENDING.amountKobo += amt;
      } else if (row.status === ManualDepositStatus.APPROVED) {
        depositsPipeline.APPROVED.count += row._count._all;
        depositsPipeline.APPROVED.amountKobo += amt;
      } else if (row.status === ManualDepositStatus.REJECTED) {
        depositsPipeline.REJECTED.count += row._count._all;
        depositsPipeline.REJECTED.amountKobo += amt;
      }
    }

    const claimsCounts: Record<ClaimStatus, number> = {
      PENDING_REVIEW: 0,
      DOCUMENTS_REQUESTED: 0,
      APPROVED_FOR_PAYOUT: 0,
      COMPLETED: 0,
      REJECTED: 0,
    };
    for (const row of claimsGrouped) {
      claimsCounts[row.status] = row._count._all;
    }

    return {
      filters: {
        range,
        cycleId: cycleId ?? null,
        availableCycles: cycles.map((c) => ({
          id: c.id,
          cycleName: c.cycleName,
          status: c.status,
        })),
      },
      summary: {
        totalAumKobo: totalAumKobo.toString(),
        spendableWalletKobo: spendableWalletKobo.toString(),
        lockedWalletKobo: lockedWalletKobo.toString(),
        totalCapitalInvestedKobo: totalCapitalInvestedKobo.toString(),
        totalProfitDistributedKobo: totalProfitDistributedKobo.toString(),
        totalInvestorProfitKobo: totalInvestorProfitKobo.toString(),
        totalOrgProfitKobo: totalOrgProfitKobo.toString(),
        totalVentureAllocatedKobo: totalVentureAllocatedKobo.toString(),
        totalVentureExpectedProfitKobo:
          totalVentureExpectedProfitKobo.toString(),
        totalVentureRealizedProfitKobo:
          totalVentureRealizedProfitKobo.toString(),
        totalDepositsKobo: totalDepositsKobo.toString(),
        totalPayoutsKobo: totalPayoutsKobo.toString(),
        ledgerIncomeKobo: ledgerIncomeKobo.toString(),
        ledgerExpenseKobo: ledgerExpenseKobo.toString(),
        netLedgerBalanceKobo: netLedgerBalanceKobo.toString(),
        totalUsers,
        activeInvestors: distinctInvestors.length,
        verifiedKycUsers: kycCounts.VERIFIED,
      },
      cashflowSeries,
      cyclePerformance,
      ledgerSeries,
      venturesReport,
      memberFunnel: [
        { stage: "Total Accounts", count: totalUsers },
        { stage: "Email Verified", count: emailVerifiedUsers },
        { stage: "KYC Submitted", count: kycSubmittedProfiles },
        { stage: "KYC Verified", count: kycCounts.VERIFIED },
        { stage: "Active Investors", count: distinctInvestors.length },
      ],
      memberBreakdown: {
        roles: roleCounts,
        accountStatus: {
          ACTIVE: activeUsers,
          SUSPENDED: suspendedUsers,
          DECEASED: deceasedUsers,
        },
        kycStatus: kycCounts,
      },
      operationsPipeline: {
        withdrawals: [
          {
            status: "Pending",
            count: withdrawalsPipeline.PENDING.count,
            amountKobo: withdrawalsPipeline.PENDING.amountKobo.toString(),
            amountNaira: koboToChartNaira(withdrawalsPipeline.PENDING.amountKobo),
          },
          {
            status: "Approved",
            count: withdrawalsPipeline.APPROVED.count,
            amountKobo: withdrawalsPipeline.APPROVED.amountKobo.toString(),
            amountNaira: koboToChartNaira(withdrawalsPipeline.APPROVED.amountKobo),
          },
          {
            status: "Processed",
            count: withdrawalsPipeline.PROCESSED.count,
            amountKobo: withdrawalsPipeline.PROCESSED.amountKobo.toString(),
            amountNaira: koboToChartNaira(withdrawalsPipeline.PROCESSED.amountKobo),
          },
          {
            status: "Rejected",
            count: withdrawalsPipeline.REJECTED.count,
            amountKobo: withdrawalsPipeline.REJECTED.amountKobo.toString(),
            amountNaira: koboToChartNaira(withdrawalsPipeline.REJECTED.amountKobo),
          },
        ],
        manualDeposits: [
          {
            status: "Pending",
            count: depositsPipeline.PENDING.count,
            amountKobo: depositsPipeline.PENDING.amountKobo.toString(),
            amountNaira: koboToChartNaira(depositsPipeline.PENDING.amountKobo),
          },
          {
            status: "Approved",
            count: depositsPipeline.APPROVED.count,
            amountKobo: depositsPipeline.APPROVED.amountKobo.toString(),
            amountNaira: koboToChartNaira(depositsPipeline.APPROVED.amountKobo),
          },
          {
            status: "Rejected",
            count: depositsPipeline.REJECTED.count,
            amountKobo: depositsPipeline.REJECTED.amountKobo.toString(),
            amountNaira: koboToChartNaira(depositsPipeline.REJECTED.amountKobo),
          },
        ],
        deceasedClaims: claimsCounts,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
