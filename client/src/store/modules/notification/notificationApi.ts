import { rootApi } from "@/store/rootApi";
import type { ApiResponse } from "@/types";
import type {
  ListNotificationsParams,
  NotificationItem,
  PaginatedNotifications,
  UnreadCountResponse,
} from "./Notification.types";

export const notificationApi = rootApi.injectEndpoints({
  endpoints: (build) => ({
    listNotifications: build.query<
      ApiResponse<PaginatedNotifications>,
      ListNotificationsParams | void
    >({
      query: (params) => {
        const page = params?.page ?? 1;
        const limit = params?.limit ?? 20;
        let url = `/notifications?page=${page}&limit=${limit}`;
        if (params?.unreadOnly) {
          url += `&unreadOnly=true`;
        }
        return { url };
      },
      providesTags: ["Notifications"],
    }),

    getUnreadNotificationCount: build.query<
      ApiResponse<UnreadCountResponse>,
      void
    >({
      query: () => ({
        url: `/notifications/unread-count`,
      }),
      providesTags: ["Notifications"],
    }),

    markNotificationAsRead: build.mutation<
      ApiResponse<{ notification: NotificationItem }>,
      string
    >({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: "PATCH",
      }),
      invalidatesTags: ["Notifications", "Dashboard"],
    }),

    markAllNotificationsAsRead: build.mutation<
      ApiResponse<{ updatedCount: number }>,
      void
    >({
      query: () => ({
        url: `/notifications/read-all`,
        method: "PATCH",
      }),
      invalidatesTags: ["Notifications", "Dashboard"],
    }),

    getVapidPublicKey: build.query<
      ApiResponse<{ publicKey: string; enabled: boolean }>,
      void
    >({
      query: () => ({
        url: `/notifications/push/vapid-public-key`,
      }),
    }),

    subscribePush: build.mutation<
      ApiResponse<{ subscribed: boolean; id: string }>,
      {
        endpoint: string;
        keys: { p256dh: string; auth: string };
      }
    >({
      query: (body) => ({
        url: `/notifications/push/subscribe`,
        method: "POST",
        body,
      }),
    }),

    unsubscribePush: build.mutation<
      ApiResponse<{ removed: number }>,
      { endpoint: string }
    >({
      query: (body) => ({
        url: `/notifications/push/unsubscribe`,
        method: "POST",
        body,
      }),
    }),
  }),
  overrideExisting: process.env.NODE_ENV !== "production",
});

export const {
  useListNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkNotificationAsReadMutation,
  useMarkAllNotificationsAsReadMutation,
  useGetVapidPublicKeyQuery,
  useSubscribePushMutation,
  useUnsubscribePushMutation,
} = notificationApi;
