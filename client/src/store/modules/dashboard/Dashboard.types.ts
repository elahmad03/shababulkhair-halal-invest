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
