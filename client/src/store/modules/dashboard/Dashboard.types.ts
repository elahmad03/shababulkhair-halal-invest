export type DashboardCycleStatus =
  | "PENDING"
  | "OPEN_FOR_INVESTMENT"
  | "ACTIVE"
  | "CLOSING"
  | "COMPLETED";

export interface MemberDashboardData {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    kycStatus: "NOT_SUBMITTED" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";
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
    cycleStatus: DashboardCycleStatus;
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

export interface DashboardKpiData {
  totalCapitalUnderManagement: string;
  totalProfitDistributed: string;
  activeInvestors: number;
  pendingWithdrawals: number;
}

export interface CycleWithProgress {
  id: string;
  cycleName: string;
  status: DashboardCycleStatus;
  capitalTargetKobo: string;
  capitalRaisedKobo: string;
  investorCount: number;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  progress: number;
}

export interface ActivityLog {
  id: string;
  type: "registration" | "investment" | "withdrawal" | "kyc_approved";
  userId: string;
  userName: string;
  description: string;
  amountKobo?: string;
  timestamp: string;
}

export interface PendingTasksData {
  pendingWithdrawalsCount: number;
  pendingKycCount: number;
  pendingLedgerEntriesCount: number;
}

export interface WalletSnapshot {
  totalBalanceKobo: string;
  totalLockedKobo: string;
  recentTransactionsCount: number;
}

export type AnalyticsRange = "30d" | "90d" | "12m" | "all";

export interface PlatformAnalyticsQuery {
  range?: AnalyticsRange;
  cycleId?: string;
}

export interface PlatformAnalyticsData {
  filters: {
    range: AnalyticsRange;
    cycleId: string | null;
    availableCycles: Array<{
      id: string;
      cycleName: string;
      status: DashboardCycleStatus;
    }>;
  };
  summary: {
    totalAumKobo: string;
    spendableWalletKobo: string;
    lockedWalletKobo: string;
    totalCapitalInvestedKobo: string;
    totalProfitDistributedKobo: string;
    totalInvestorProfitKobo: string;
    totalOrgProfitKobo: string;
    totalVentureAllocatedKobo: string;
    totalVentureExpectedProfitKobo: string;
    totalVentureRealizedProfitKobo: string;
    totalDepositsKobo: string;
    totalPayoutsKobo: string;
    ledgerIncomeKobo: string;
    ledgerExpenseKobo: string;
    netLedgerBalanceKobo: string;
    totalUsers: number;
    activeInvestors: number;
    verifiedKycUsers: number;
  };
  cashflowSeries: Array<{
    bucketKey: string;
    label: string;
    depositsKobo: string;
    depositsNaira: number;
    investmentsKobo: string;
    investmentsNaira: number;
    profitsKobo: string;
    profitsNaira: number;
    withdrawalsKobo: string;
    withdrawalsNaira: number;
  }>;
  cyclePerformance: Array<{
    id: string;
    cycleName: string;
    status: DashboardCycleStatus;
    investorCount: number;
    ventureCount: number;
    sharesAllocated: string;
    capitalRaisedKobo: string;
    capitalRaisedNaira: number;
    ventureAllocatedKobo: string;
    ventureAllocatedNaira: number;
    expectedProfitKobo: string;
    expectedProfitNaira: number;
    realizedProfitKobo: string;
    realizedProfitNaira: number;
    investorPoolKobo: string;
    investorPoolNaira: number;
    orgShareKobo: string;
    orgShareNaira: number;
  }>;
  ledgerSeries: Array<{
    bucketKey: string;
    label: string;
    incomeKobo: string;
    incomeNaira: number;
    expenseKobo: string;
    expenseNaira: number;
    closingBalanceKobo: string;
    closingBalanceNaira: number;
  }>;
  venturesReport: Array<{
    id: string;
    cycleId: string;
    cycleName: string;
    companyName: string;
    status: "FUNDED" | "OPERATING" | "LIQUIDATED";
    allocatedAmountKobo: string;
    expectedProfitKobo: string;
    profitRealizedKobo: string;
    roiPercentage: number;
  }>;
  memberFunnel: Array<{
    stage: string;
    count: number;
  }>;
  memberBreakdown: {
    roles: {
      ADMIN: number;
      COMMITTEE: number;
      MEMBER: number;
    };
    accountStatus: {
      ACTIVE: number;
      SUSPENDED: number;
      DECEASED: number;
    };
    kycStatus: {
      NOT_SUBMITTED: number;
      PENDING_REVIEW: number;
      VERIFIED: number;
      REJECTED: number;
    };
  };
  operationsPipeline: {
    withdrawals: Array<{
      status: string;
      count: number;
      amountKobo: string;
      amountNaira: number;
    }>;
    manualDeposits: Array<{
      status: string;
      count: number;
      amountKobo: string;
      amountNaira: number;
    }>;
    deceasedClaims: {
      PENDING_REVIEW: number;
      DOCUMENTS_REQUESTED: number;
      APPROVED_FOR_PAYOUT: number;
      COMPLETED: number;
      REJECTED: number;
    };
  };
  generatedAt: string;
}
