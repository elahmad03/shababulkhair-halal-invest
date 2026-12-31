import { rootApi } from "@/store/rootApi";
import type { ApiResponse } from "@/types";
import type {
  ActivityLog,
  AnalyticsRange,
  CycleWithProgress,
  DashboardKpiData,
  MemberDashboardData,
  PendingTasksData,
  PlatformAnalyticsData,
  PlatformAnalyticsQuery,
  WalletSnapshot,
} from "./Dashboard.types";

export type {
  ActivityLog,
  AnalyticsRange,
  CycleWithProgress,
  DashboardCycleStatus,
  DashboardKpiData,
  MemberDashboardData,
  PendingTasksData,
  PlatformAnalyticsData,
  PlatformAnalyticsQuery,
  WalletSnapshot,
} from "./Dashboard.types";

// ─── API ──────────────────────────────────────────────────────────────────────

export const dashboardApi = rootApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /dashboard/member
    // Aggregated member dashboard overview (wallet, portfolio, open cycle, recent transactions)
    getMemberDashboard: build.query<ApiResponse<MemberDashboardData>, void>({
      query: () => ({
        url: "/dashboard/member",
      }),
      providesTags: [
        "Dashboard",
        "Wallet",
        "Cycles",
        "Ledger",
        "Users",
        "Withdrawals",
        "Kyc",
        "Notifications",
      ],
    }),

    // GET /admin/dashboard/kpi
    // Returns high-level metrics for the dashboard KPI cards
    getDashboardKpi: build.query<ApiResponse<DashboardKpiData>, void>({
      query: () => ({
        url: "/admin/dashboard/kpi",
      }),
      providesTags: ["Dashboard", "Wallet", "Cycles", "Withdrawals"],
    }),

    // GET /admin/dashboard/current-cycle
    // Returns the current active cycle with progress info
    getCurrentCycleDetails: build.query<ApiResponse<CycleWithProgress | null>, void>({
      query: () => ({
        url: "/admin/dashboard/current-cycle",
      }),
      providesTags: ["Dashboard", "Cycles"],
    }),

    // GET /admin/dashboard/recent-activities?limit=10
    // Returns recent platform activities (registrations, investments, withdrawals, KYC approvals)
    getRecentActivities: build.query<ApiResponse<ActivityLog[]>, { limit?: number }>({
      query: ({ limit = 10 }) => ({
        url: `/admin/dashboard/recent-activities?limit=${limit}`,
      }),
      providesTags: ["Dashboard"],
    }),

    // GET /admin/dashboard/pending-tasks
    // Returns counts of pending tasks (withdrawals, KYC, ledger entries)
    getPendingTasks: build.query<ApiResponse<PendingTasksData>, void>({
      query: () => ({
        url: "/admin/dashboard/pending-tasks",
      }),
      providesTags: ["Dashboard", "Withdrawals", "Kyc", "Cycles"],
    }),

    // GET /admin/dashboard/wallet-snapshot
    // Returns overall wallet metrics (total balance, locked funds, recent transaction count)
    getWalletSnapshot: build.query<ApiResponse<WalletSnapshot>, void>({
      query: () => ({
        url: "/admin/dashboard/wallet-snapshot",
      }),
      providesTags: ["Dashboard", "Wallet"],
    }),

    // GET /admin/withdrawals/pending?limit=5
    // Returns list of pending withdrawal requests (for quick access)
    getPendingWithdrawals: build.query<
      ApiResponse<{
        id: string;
        userId: string;
        userName: string;
        amountKobo: string;
        status: string;
        requestedAt: string;
      }[]>,
      { limit?: number }
    >({
      query: ({ limit = 5 }) => ({
        url: `/admin/withdrawals/pending?limit=${limit}`,
      }),
      providesTags: ["Dashboard", "Withdrawals"],
    }),

    // GET /kyc/pending?limit=5
    // Returns list of pending KYC submissions (for quick access)
    getDashboardPendingKyc: build.query<
      ApiResponse<{
        id: string;
        userId: string;
        userName: string;
        email: string;
        submittedAt: string;
        status: string;
      }[]>,
      { limit?: number }
    >({
      query: ({ limit = 5 }) => ({
        url: `/kyc/pending?limit=${limit}`,
      }),
      providesTags: ["Dashboard", "Kyc"],
    }),

    // GET /admin/dashboard/analytics
    // Comprehensive platform analytics and reporting aggregations
    getPlatformAnalytics: build.query<
      ApiResponse<PlatformAnalyticsData>,
      PlatformAnalyticsQuery | void
    >({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params?.range) searchParams.set("range", params.range);
        if (params?.cycleId) searchParams.set("cycleId", params.cycleId);
        const qs = searchParams.toString();
        return {
          url: `/admin/dashboard/analytics${qs ? `?${qs}` : ""}`,
        };
      },
      providesTags: [
        "Dashboard",
        "Wallet",
        "Deposits",
        "Cycles",
        "Ventures",
        "OrgLedger",
        "Withdrawals",
        "Emergency",
        "Users",
        "Kyc",
      ],
    }),
  }),
  overrideExisting: process.env.NODE_ENV !== "production",
});

// ─── Hooks ────────────────────────────────────────────────────────────────────

export const {
  useGetMemberDashboardQuery,
  useGetDashboardKpiQuery,
  useGetCurrentCycleDetailsQuery,
  useGetRecentActivitiesQuery,
  useGetPendingTasksQuery,
  useGetWalletSnapshotQuery,
  useGetPendingWithdrawalsQuery,
  useGetDashboardPendingKycQuery,
  useGetPlatformAnalyticsQuery,
} = dashboardApi;
