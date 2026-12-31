import { rootApi } from "@/store/rootApi";
import type {
  User,
  UserDetail,
  UserKyc,
  Investment,
  Transaction,
  ListUsersResponse,
  UserTransactionsResponse,
  EditUserInput,
  UserPreferences,
  UpdatePreferencesInput,
  BankAccount,
  CreateBankAccountInput,
  CreateUserInput,
  CreateUserResponse,
} from "./User.types";

export type {
  UserRole,
  AccountStatus,
  KycStatusType,
  EditUserInput,
  UserEditLogItem,
  KycVersionItem,
  User,
  UserDetail,
  UserKyc,
  Investment,
  Transaction,
  ListUsersResponse,
  UserTransactionsResponse,
  UserPreferences,
  UpdatePreferencesInput,
  BankAccount,
  CreateBankAccountInput,
  CreateUserInput,
  CreateUserResponse,
} from "./User.types";

/**
 * Every endpoint on this backend wraps its payload like:
 *   { success: boolean, data: T, message: string }
 * `unwrap` pulls `.data` out in `transformResponse` so components never
 * have to think about the envelope — `useGetMeQuery()` returns the user,
 * not `{ success, data, message }`.
 */
interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
}

function unwrap<T>(response: ApiEnvelope<T>): T {
  return response.data;
}

export const userApi = rootApi.injectEndpoints({
  endpoints: (builder) => ({
    // ── Register new user (Admin only)
    createUser: builder.mutation<CreateUserResponse, CreateUserInput>({
      query: (body) => ({
        url: "/users/admin/users",
        method: "POST",
        body,
      }),
      transformResponse: unwrap<CreateUserResponse>,
      invalidatesTags: ["Users", "Dashboard"],
    }),

    // ── List all users with filters
    listUsers: builder.query<
      ListUsersResponse,
      {
        page?: number;
        limit?: number;
        search?: string;
        role?: string;
        status?: string;
        kycStatus?: string;
        isEmailVerified?: string;
        sortBy?: "createdAt" | "name" | "email";
        sortOrder?: "asc" | "desc";
      }
    >({
      query: (params) => ({
        url: "/users/admin/users",
        method: "GET",
        params,
      }),
      transformResponse: unwrap<ListUsersResponse>,
      providesTags: ["Users"],
    }),

    // ── Get user detail
    getUser: builder.query<UserDetail, string>({
      query: (id) => ({
        url: `/users/admin/users/${id}`,
        method: "GET",
      }),
      transformResponse: unwrap<UserDetail>,
      providesTags: ["Users"],
    }),

    // ── Get user KYC
    getUserKyc: builder.query<UserKyc, string>({
      query: (id) => ({
        url: `/users/admin/users/${id}/kyc`,
        method: "GET",
      }),
      transformResponse: unwrap<UserKyc>,
      providesTags: ["Users"],
    }),

    // ── Get user investments
    getUserInvestments: builder.query<Investment[], string>({
      query: (id) => ({
        url: `/users/admin/users/${id}/investments`,
        method: "GET",
      }),
      transformResponse: unwrap<Investment[]>,
      providesTags: ["Users"],
    }),

    // ── Get user transactions
    getUserTransactions: builder.query<
      UserTransactionsResponse,
      { id: string; page?: number; limit?: number }
    >({
      query: ({ id, page = 1, limit = 10 }) => ({
        url: `/users/admin/users/${id}/transactions`,
        method: "GET",
        params: { page, limit },
      }),
      transformResponse: unwrap<UserTransactionsResponse>,
      providesTags: ["Users"],
    }),

    // ── Get current user profile
    getMe: builder.query<UserDetail, void>({
      query: () => ({
        url: "/users/me",
        method: "GET",
      }),
      transformResponse: unwrap<UserDetail>,
      providesTags: ["Users"],
    }),

    // ── Get current user's investment preferences
    getMyPreferences: builder.query<UserPreferences, void>({
      query: () => ({
        url: "/users/me/preferences",
        method: "GET",
      }),
      transformResponse: unwrap<UserPreferences>,
      providesTags: ["UserProfile"],
    }),

    // ── Update current user's investment preferences
    updateMyPreferences: builder.mutation<UserPreferences, UpdatePreferencesInput>({
      query: (body) => ({
        url: "/users/me/preferences",
        method: "PUT",
        body,
      }),
      transformResponse: unwrap<UserPreferences>,
      invalidatesTags: ["UserProfile", "Dashboard"],
    }),

    // ── List current user's saved bank accounts
    getMyBankAccounts: builder.query<BankAccount[], void>({
      query: () => ({
        url: "/users/me/bank-accounts",
        method: "GET",
      }),
      transformResponse: unwrap<BankAccount[]>,
      providesTags: ["UserProfile"],
    }),

    // ── Add or update a saved bank account
    addBankAccount: builder.mutation<BankAccount, CreateBankAccountInput>({
      query: (body) => ({
        url: "/users/me/bank-accounts",
        method: "POST",
        body,
      }),
      transformResponse: unwrap<BankAccount>,
      invalidatesTags: ["UserProfile", "Emergency"],
    }),

    // ── Mark a saved bank account as default
    setDefaultBankAccount: builder.mutation<BankAccount, string>({
      query: (id) => ({
        url: `/users/me/bank-accounts/${id}/default`,
        method: "PATCH",
      }),
      transformResponse: unwrap<BankAccount>,
      invalidatesTags: ["UserProfile", "Emergency"],
    }),

    // ── Delete a saved bank account
    deleteBankAccount: builder.mutation<{ deleted: boolean; id: string }, string>({
      query: (id) => ({
        url: `/users/me/bank-accounts/${id}`,
        method: "DELETE",
      }),
      transformResponse: unwrap<{ deleted: boolean; id: string }>,
      invalidatesTags: ["UserProfile", "Emergency"],
    }),

    // ── Update user status
    updateUserStatus: builder.mutation<
      UserDetail,
      { id: string; status: "ACTIVE" | "SUSPENDED" }
    >({
      query: ({ id, status }) => ({
        url: `/users/admin/users/${id}/status`,
        method: "PATCH",
        body: { status },
      }),
      transformResponse: unwrap<UserDetail>,
      invalidatesTags: ["Users"],
    }),

    // ── Edit user details (Admin only)
    editUser: builder.mutation<
      UserDetail,
      { id: string; data: EditUserInput }
    >({
      query: ({ id, data }) => ({
        url: `/users/admin/users/${id}`,
        method: "PATCH",
        body: data,
      }),
      transformResponse: unwrap<UserDetail>,
      invalidatesTags: ["Users"],
    }),
  }),
  overrideExisting: process.env.NODE_ENV !== "production",
});

export const {
  useCreateUserMutation,
  useListUsersQuery,
  useGetUserQuery,
  useGetUserKycQuery,
  useGetUserInvestmentsQuery,
  useGetUserTransactionsQuery,
  useGetMeQuery,
  useGetMyPreferencesQuery,
  useUpdateMyPreferencesMutation,
  useGetMyBankAccountsQuery,
  useAddBankAccountMutation,
  useSetDefaultBankAccountMutation,
  useDeleteBankAccountMutation,
  useUpdateUserStatusMutation,
  useEditUserMutation,
} = userApi;
