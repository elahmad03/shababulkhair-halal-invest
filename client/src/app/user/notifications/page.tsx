"use client";

import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  useListNotificationsQuery,
  useMarkAllNotificationsAsReadMutation,
  useMarkNotificationAsReadMutation,
} from "@/store/hooks";
import type { NotificationItem } from "@/store/modules/notification";
import { NotificationDetailModal } from "@/components/user/notifications/NotificationDetailModal";

export default function UserNotificationsPage() {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const {
    data: response,
    isLoading,
    isError,
    error,
  } = useListNotificationsQuery({
    page,
    limit: 15,
    unreadOnly: filter === "unread",
  });

  const [markAsRead] = useMarkNotificationAsReadMutation();
  const [markAllAsRead, { isLoading: isMarkingAll }] =
    useMarkAllNotificationsAsReadMutation();

  const notifications = response?.data?.notifications ?? [];
  const unreadCount = response?.data?.unreadCount ?? 0;
  const totalPages = response?.data?.totalPages ?? 1;

  const handleFilterChange = (nextFilter: string) => {
    setFilter(nextFilter === "unread" ? "unread" : "all");
    setPage(1);
  };

  const handleNotificationClick = async (notification: NotificationItem) => {
    setSelectedNotification({ ...notification, isRead: true });
    setModalOpen(true);

    if (!notification.isRead) {
      try {
        await markAsRead(notification.id).unwrap();
      } catch {
        // Keep modal open even if mark-as-read fails silently
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead().unwrap();
    } catch {
      // Handled by RTK Query error state
    }
  };

  return (
    <div className="mx-auto max-w-screen-lg space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Notifications
          </h1>
          <p className="text-sm text-muted-foreground">
            {unreadCount > 0
              ? `${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}`
              : "You are all caught up"}
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            onClick={handleMarkAllRead}
            disabled={isMarkingAll}
            className="w-full rounded-lg sm:w-auto"
          >
            {isMarkingAll ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCheck className="mr-2 h-4 w-4" />
            )}
            Mark all as read
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <Tabs value={filter} onValueChange={handleFilterChange} className="w-full">
        <TabsList className="grid w-full max-w-xs grid-cols-2 rounded-lg">
          <TabsTrigger value="all" className="rounded-md">
            All
          </TabsTrigger>
          <TabsTrigger value="unread" className="rounded-md gap-2">
            Unread
            {unreadCount > 0 && (
              <Badge
                variant="secondary"
                className="rounded-full px-1.5 py-0 font-mono text-[10px]"
              >
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="space-y-3 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Loading notifications...
            </p>
          </div>
        </div>
      ) : isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error &&
            typeof error === "object" &&
            "data" in error &&
            typeof error.data === "object" &&
            error.data !== null &&
            "message" in error.data
              ? (error.data as { message: string }).message
              : "Failed to load notifications. Please try again."}
          </AlertDescription>
        </Alert>
      ) : notifications.length === 0 ? (
        <Card className="rounded-xl border-border bg-card">
          <CardContent className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <Bell className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-base font-medium text-foreground">
              {filter === "unread"
                ? "No unread notifications"
                : "No notifications yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {filter === "unread"
                ? "Switch to All to view your past notifications."
                : "We will notify you when cycle, wallet, or KYC updates happen."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const createdDate = new Date(notification.createdAt);
            const timeAgo = !isNaN(createdDate.getTime())
              ? formatDistanceToNow(createdDate, { addSuffix: true })
              : "";

            return (
              <Card
                key={notification.id}
                onClick={() => handleNotificationClick(notification)}
                className={cn(
                  "cursor-pointer rounded-xl border-border bg-card transition-colors hover:bg-muted/30",
                  !notification.isRead && "border-primary/40 bg-primary/5"
                )}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        !notification.isRead
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      <Bell className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h2
                            className={cn(
                              "truncate text-sm sm:text-base text-foreground",
                              !notification.isRead
                                ? "font-semibold"
                                : "font-medium"
                            )}
                          >
                            {notification.title}
                          </h2>
                          {!notification.isRead && (
                            <Badge variant="default" className="rounded-md text-[10px]">
                              New
                            </Badge>
                          )}
                        </div>
                        {timeAgo && (
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {timeAgo}
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {notification.message}
                      </p>

                      {notification.link && (
                        <p className="text-xs font-medium text-primary">
                          Click to read & view details →
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || isLoading}
            className="rounded-lg"
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            Previous
          </Button>
          <span className="font-mono text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || isLoading}
            className="rounded-lg"
          >
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      )}

      <NotificationDetailModal
        notification={selectedNotification}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </div>
  );
}
