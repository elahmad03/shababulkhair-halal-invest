import { rootApi } from "@/store/rootApi";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface WalletBalance {
  balanceKobo: string;
  lockedBalanceKobo: string;
  totalKobo: string;
  activeCycleLockedKobo?: string;
  pendingWithdrawalKobo?: string;
}

export interface WalletTransaction {
  id: string;
  transactionRef: string;
  transactionType: string;
  amountKobo: string;
  transactionStatus: string;
  narration: string | null;
  createdAt: string;
}

export interface WalletSummary {
  balanceKobo: string;
  lockedBalanceKobo: string;
  activeCycleLockedKobo?: string;
  pendingWithdrawalKobo?: string;
  recentTransactions: WalletTransaction[];
}

export interface InitializeDepositRequest {
  amountNaira: number;
}

export interface InitializeDepositResponse {
  transactionRef: string;
  amountKobo: string;
  authorizationUrl: string;
  accessCode: string;
}

export interface WithdrawRequest {
  amountKobo: number;
  disbursementType: "WALLET_BALANCE" | "PROFIT_ONLY" | "FULL_DIVESTMENT";
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface WithdrawResponse {
  requestId: string;
  status: string;
  amountKobo: string;
  disbursementType?: "WALLET_BALANCE" | "PROFIT_ONLY" | "FULL_DIVESTMENT";
}

export interface AdminAdjustRequest {
  userId: string;
  amountKobo: number;
  narration: string;
}

export interface AdminAdjustResponse {
  adjusted: boolean;
  transactionId: string;
  newBalance: string;
}

export interface ResolveWithdrawalRequest {
  status: "APPROVED" | "TRANSFERRED" | "COMPLETED" | "REJECTED";
  adminNotes?: string;
}

export interface ResolveWithdrawalResponse {
  requestId: string;
  status: "APPROVED" | "TRANSFERRED" | "COMPLETED" | "REJECTED";
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amountKobo: string;
  disbursementType: "WALLET_BALANCE" | "PROFIT_ONLY" | "FULL_DIVESTMENT";
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: "PENDING" | "APPROVED" | "TRANSFERRED" | "COMPLETED" | "REJECTED";
  adminNote?: string | null;
  rejectionReason?: string | null;
  requestedAt: string;
  processedAt?: string | null;
}

export interface TransactionsResponse {
  transactions: WalletTransaction[];
  total: number;
  page: number;
  limit: number;
}

export interface ListWithdrawalsRequest {
  status?: "PENDING" | "APPROVED" | "TRANSFERRED" | "COMPLETED" | "PROCESSED" | "REJECTED";
  page?: number;
  limit?: number;
}

export interface WithdrawalStatusCounts {
  PENDING: number;
  APPROVED: number;
  TRANSFERRED: number;
  COMPLETED: number;
  REJECTED: number;
}

export interface WithdrawalAnalytics {
  totalRequestedKobo: string;
  pendingKobo: string;
  approvedKobo: string;
  processedKobo: string;
  rejectedKobo: string;
}

export interface ListWithdrawalsResponse {
  data: WithdrawalRecord[];
  counts?: WithdrawalStatusCounts;
  analytics?: WithdrawalAnalytics;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export type ManualDepositStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ManualDepositBankDetails {
  bankName: string;
  accountNumber: string;
  accountName: string;
  minimumDepositNaira: number;
  minimumDepositKobo: string;
  maxFileSizeBytes: number;
  allowedMimeTypes: string[];
}

export interface ManualDepositRecord {
  id: string;
  transactionRef?: string | null;
  amountKobo: string;
  senderName: string | null;
  transferReference: string | null;
  bankName: string;
  accountNumber: string;
  accountName: string;
  receiptOriginalName: string;
  receiptMimeType: string;
  receiptSizeBytes?: number;
  status: ManualDepositStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface AdminManualDepositRecord extends ManualDepositRecord {
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  adminNote: string | null;
  reviewedByName: string | null;
}

export interface ManualDepositCounts {
  PENDING: number;
  APPROVED: number;
  REJECTED: number;
}

export interface ListMyManualDepositsResponse {
  deposits: ManualDepositRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ListAdminManualDepositsResponse {
  data: AdminManualDepositRecord[];
  counts: ManualDepositCounts;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ResolveManualDepositRequest {
  status: "APPROVED" | "REJECTED";
  rejectionReason?: string;
  adminNote?: string;
}

export interface ResolveManualDepositResponse {
  depositId: string;
  transactionRef?: string | null;
  status: "APPROVED" | "REJECTED";
}

export interface ReceiptBlobResult {
  objectUrl: string;
  mimeType: string;
}

// Result of GET /wallet/transactions/:reference/status — used to poll for the
// outcome of a deposit after Paystack redirects back to /payment/callback.
export interface TransactionStatusResponse {
  transactionRef: string;
  transactionType: string;
  amountKobo: string;
  transactionStatus: "PENDING" | "COMPLETED" | "FAILED";
  createdAt: string;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const walletApi = rootApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/wallet/me - Get authenticated user's wallet
    getMyWallet: build.query<{ data: WalletBalance }, void>({
      query: () => ({ url: "/wallet/me" }),
      providesTags: ["Wallet"],
    }),

    // GET /api/wallet/summary - Get wallet summary with recent transactions
    getWalletSummary: build.query<{ data: WalletSummary }, void>({
      query: () => ({ url: "/wallet/summary" }),
      providesTags: ["Wallet"],
    }),

    // GET /api/wallet/deposit/bank-details - Get Lotus Bank manual transfer details
    getManualDepositBankDetails: build.query<
      { data: ManualDepositBankDetails },
      void
    >({
      query: () => ({ url: "/wallet/deposit/bank-details" }),
    }),

    // POST /api/wallet/deposit/manual - Submit manual deposit proof of payment
    submitManualDeposit: build.mutation<
      { data: ManualDepositRecord },
      FormData
    >({
      query: (formData) => ({
        url: "/wallet/deposit/manual",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Wallet", "Deposits", "Dashboard", "Notifications"],
    }),

    // GET /api/wallet/deposits - List member's manual deposit proofs
    listMyManualDeposits: build.query<
      { data: ListMyManualDepositsResponse },
      { status?: ManualDepositStatus; page?: number; limit?: number } | void
    >({
      query: (params) => {
        const page = params?.page ?? 1;
        const limit = params?.limit ?? 10;
        let url = `/wallet/deposits?page=${page}&limit=${limit}`;
        if (params?.status) url += `&status=${params.status}`;
        return { url };
      },
      providesTags: ["Deposits"],
    }),

    // GET /api/wallet/deposits/:id/receipt - Fetch authenticated receipt file blob
    fetchDepositReceipt: build.mutation<ReceiptBlobResult, string>({
      query: (depositId) => ({
        url: `/wallet/deposits/${depositId}/receipt`,
        method: "GET",
        responseHandler: async (response) => {
          if (!response.ok) {
            const text = await response.text();
            try {
              return JSON.parse(text);
            } catch {
              return { error: "Failed to load payment receipt" };
            }
          }
          const blob = await response.blob();
          const mimeType =
            response.headers.get("Content-Type") ||
            blob.type ||
            "application/octet-stream";
          return {
            objectUrl: URL.createObjectURL(blob),
            mimeType,
          };
        },
      }),
    }),

    // POST /api/wallet/deposit/initialize - Initialize Paystack deposit
    initializeDeposit: build.mutation<{ data: InitializeDepositResponse }, InitializeDepositRequest>({
      query: (body) => ({ 
        url: "/wallet/deposit/initialize", 
        method: "POST", 
        body 
      }),
      invalidatesTags: ["Wallet"],
    }),

    // POST /api/wallet/withdraw - Request withdrawal
    requestWithdrawal: build.mutation<{ data: WithdrawResponse }, WithdrawRequest>({
      query: (body) => ({ 
        url: "/wallet/withdraw", 
        method: "POST", 
        body 
      }),
      invalidatesTags: ["Wallet", "Withdrawals"],
    }),

    // GET /api/wallet/transactions - Get transaction history
    getTransactions: build.query<
      { data: TransactionsResponse },
      { page?: number; limit?: number }
    >({
      query: ({ page = 1, limit = 20 }) => ({
        url: `/wallet/transactions?page=${page}&limit=${limit}`,
      }),
      providesTags: ["Wallet"],
    }),

    // GET /api/wallet/transactions/:reference/status - Poll deposit status
    // after Paystack redirects back to /payment/callback. Backed by our own
    // DB (populated by the webhook), not a re-call to Paystack.
    getTransactionStatus: build.query<{ data: TransactionStatusResponse }, string>({
      query: (reference) => ({ url: `/wallet/transactions/${reference}/status` }),
      providesTags: ["Wallet"],
    }),

    // ─── ADMIN ENDPOINTS ────────────────────────────────────────────────────
    
    // GET /api/wallet/admin/:userId - Get user's wallet as admin
    getAdminWallet: build.query<{ data: WalletBalance }, string>({
      query: (userId) => ({ url: `/wallet/admin/${userId}` }),
      providesTags: ["Wallet"],
    }),

    // POST /api/wallet/admin/adjust - Admin manual wallet adjustment
    adminAdjust: build.mutation<{ data: AdminAdjustResponse }, AdminAdjustRequest>({
      query: (body) => ({
        url: "/wallet/admin/adjust",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Wallet"],
    }),

    // GET /api/wallet/admin/deposits - List manual deposits for admin review
    listAdminManualDeposits: build.query<
      { data: ListAdminManualDepositsResponse },
      { status?: ManualDepositStatus; page?: number; limit?: number }
    >({
      query: ({ status, page = 1, limit = 20 }) => {
        let url = `/wallet/admin/deposits?page=${page}&limit=${limit}`;
        if (status) url += `&status=${status}`;
        return { url };
      },
      providesTags: ["Deposits"],
    }),

    // POST /api/wallet/admin/deposits/:id/resolve - Approve or reject manual deposit
    resolveManualDeposit: build.mutation<
      { data: ResolveManualDepositResponse },
      { id: string; body: ResolveManualDepositRequest }
    >({
      query: ({ id, body }) => ({
        url: `/wallet/admin/deposits/${id}/resolve`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Deposits", "Wallet", "Dashboard", "Notifications", "Users"],
    }),

    // POST /api/wallet/admin/withdrawals/:id/resolve - Resolve withdrawal request
    resolveWithdrawal: build.mutation<
      { data: ResolveWithdrawalResponse },
      { id: string; body: ResolveWithdrawalRequest }
    >({
      query: ({ id, body }) => ({
        url: `/wallet/admin/withdrawals/${id}/resolve`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Wallet", "Withdrawals", "Dashboard"],
    }),

    // GET /api/wallet/admin/withdrawals - List withdrawal requests
    listWithdrawals: build.query<
      { data: ListWithdrawalsResponse },
      ListWithdrawalsRequest
    >({
      query: ({ status, page = 1, limit = 20 }) => {
        let url = `/wallet/admin/withdrawals?page=${page}&limit=${limit}`;
        if (status) url += `&status=${status}`;
        return { url };
      },
      providesTags: ["Withdrawals"],
    }),
  }),
  overrideExisting: process.env.NODE_ENV !== "production",
});

export const {
  useGetMyWalletQuery,
  useGetWalletSummaryQuery,
  useGetManualDepositBankDetailsQuery,
  useSubmitManualDepositMutation,
  useListMyManualDepositsQuery,
  useFetchDepositReceiptMutation,
  useInitializeDepositMutation,
  useRequestWithdrawalMutation,
  useGetTransactionsQuery,
  useGetTransactionStatusQuery,
  useGetAdminWalletQuery,
  useAdminAdjustMutation,
  useListAdminManualDepositsQuery,
  useResolveManualDepositMutation,
  useResolveWithdrawalMutation,
  useListWithdrawalsQuery,
} = walletApi;