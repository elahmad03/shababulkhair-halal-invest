import { rootApi } from "@/store/rootApi";
import type {
  CreateEmergencyRequestPayload,
  ListAdminEmergencyRequest,
  ListAdminEmergencyResponse,
  MemberEmergencyRequest,
  MyEmergencyRequestsResponse,
  ResolveEmergencyRequestPayload,
  ResolveEmergencyResponse,
} from "./emergency.types";

export const emergencyApi = rootApi.injectEndpoints({
  endpoints: (build) => ({
    listMyEmergencyRequests: build.query<
      { data: MyEmergencyRequestsResponse },
      { page?: number; limit?: number } | void
    >({
      query: (params) => {
        const page = params && "page" in params ? params.page ?? 1 : 1;
        const limit = params && "limit" in params ? params.limit ?? 20 : 20;
        return { url: `/emergency/my-requests?page=${page}&limit=${limit}` };
      },
      providesTags: ["Emergency", "Wallet"],
    }),

    createEmergencyRequest: build.mutation<
      { data: MemberEmergencyRequest },
      CreateEmergencyRequestPayload
    >({
      query: (body) => ({
        url: "/emergency",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Emergency", "Dashboard", "Notifications"],
    }),

    listAdminEmergencyRequests: build.query<
      { data: ListAdminEmergencyResponse },
      ListAdminEmergencyRequest
    >({
      query: ({ status, page = 1, limit = 20 }) => {
        let url = `/emergency/admin/requests?page=${page}&limit=${limit}`;
        if (status) url += `&status=${status}`;
        return { url };
      },
      providesTags: ["Emergency"],
    }),

    resolveEmergencyRequest: build.mutation<
      { data: ResolveEmergencyResponse },
      { id: string; body: ResolveEmergencyRequestPayload }
    >({
      query: ({ id, body }) => ({
        url: `/emergency/admin/requests/${id}/resolve`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Emergency", "Wallet", "Dashboard", "Cycles", "Notifications"],
    }),
  }),
  overrideExisting: process.env.NODE_ENV !== "production",
});

export const {
  useListMyEmergencyRequestsQuery,
  useCreateEmergencyRequestMutation,
  useListAdminEmergencyRequestsQuery,
  useResolveEmergencyRequestMutation,
} = emergencyApi;
