import {
  CycleStatus,
  DisbursementStatus,
  KycStatus,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { NotFoundError } from "../../utils/errors";
import { serializeBigInts } from "../shared/serializer";
import WalletService from "../wallet/wallet.service";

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
}
