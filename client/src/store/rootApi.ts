import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { Mutex } from "async-mutex";
import type { RootState } from "@/store";
import { setCredentials, clearCredentials } from "@/store/modules/auth/authSlice";
import { AuthUser } from "@/types";

const mutex = new Mutex();

const baseQuery = fetchBaseQuery({
  baseUrl: process.env.NEXT_PUBLIC_API_URL,
  credentials: "include",
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.accessToken;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

const PUBLIC_AUTH_PATHS = new Set([
  "/auth/refresh",
  "/auth/sign-in",
  "/auth/sign-up",
  "/auth/otp/verify",
  "/auth/otp/resend",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

function getRequestPath(args: string | FetchArgs): string {
  const rawUrl = typeof args === "string" ? args : args.url;
  return rawUrl.split("?")[0];
}

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  await mutex.waitForUnlock();

  let result = await baseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    const requestPath = getRequestPath(args);

    // Never attempt token refresh when a public auth endpoint returns 401
    // (e.g. invalid login credentials or missing/expired refresh cookie)
    if (PUBLIC_AUTH_PATHS.has(requestPath)) {
      if (requestPath === "/auth/refresh") {
        api.dispatch(clearCredentials());
        api.dispatch(rootApi.util.resetApiState());
      }
      return result;
    }

    if (!mutex.isLocked()) {
      const release = await mutex.acquire();

      try {
        const refreshResult = await baseQuery(
          { url: "/auth/refresh", method: "POST", credentials: "include" },
          api,
          extraOptions
        );

        const refreshPayload = refreshResult.data as
          | { data?: { accessToken?: string; user?: AuthUser } }
          | undefined;

        if (refreshPayload?.data?.accessToken && refreshPayload.data.user) {
          api.dispatch(
            setCredentials({
              accessToken: refreshPayload.data.accessToken,
              user: refreshPayload.data.user,
            })
          );

          // Retry original request with fresh token
          result = await baseQuery(args, api, extraOptions);
        } else {
          // Refresh failed — clear state, AuthGuard handles redirect
          api.dispatch(clearCredentials());
          api.dispatch(rootApi.util.resetApiState());
        }
      } finally {
        release();
      }
    } else {
      // Another request already refreshing — wait then retry with new token
      await mutex.waitForUnlock();
      const token = (api.getState() as RootState).auth.accessToken;
      if (token) {
        result = await baseQuery(args, api, extraOptions);
      } else {
        // Refresh that was in flight also failed
        api.dispatch(clearCredentials());
        api.dispatch(rootApi.util.resetApiState());
      }
    }
  }

  return result;
};

export const rootApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    // Auth & User
    "Auth",
    "UserProfile",
    "Users",
    "Notifications",
    
    // KYC
    "Kyc",
    
    // Wallet & Transactions
    "Wallet",
    "Deposits",
    "Transactions",
    "Ledger",
    "Transaction",
    
    // Cycles
    "Cycles",
    
    // Ventures
    "Ventures",
    "Venture",
    
    // Organizational Ledger
    "OrgLedger",
    "Dashboard",
    "Withdrawals",
    "Emergency"
  ],
  endpoints: () => ({}),
});