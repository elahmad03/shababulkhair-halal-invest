"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  useListNotificationsQuery,
  useMarkAllNotificationsAsReadMutation,
  useMarkNotificationAsReadMutation,
} from "@/store/hooks";
import type { NotificationItem } from "@/store/modules/notification";
import { NotificationDetailModal } from "./NotificationDetailModal";

export default function NotificationDropdown() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: response, isLoading } = useListNotificationsQuery(
    { page: 1, limit: 10 },
    { pollingInterval: 60000 }
  );
  const [markAsRead] = useMarkNotificationAsReadMutation();
  const [markAllAsRead, { isLoading: isMarkingAll }] =
    useMarkAllNotificationsAsReadMutation();

  const notifications = response?.data?.notifications ?? [];
  const unreadCount = response?.data?.unreadCount ?? 0;

  const handleNotificationClick = async (notification: NotificationItem) => {
    setSelectedNotification({ ...notification, isRead: true });
    setOpen(false);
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

  const handleViewAll = () => {
    setOpen(false);
    router.push("/user/notifications");
  };

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Notifications"
            className="relative rounded-lg border border-border bg-card p-2 text-muted-foreground transition-colors hover:border-primary hover:text-primary focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px]"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-[340px] sm:w-[400px] rounded-xl border-border bg-popover p-0 text-popover-foreground"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold">Notifications</h3>
              <p className="text-xs text-muted-foreground">
                {unreadCount > 0
                  ? `${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}`
                  : "All caught up"}
              </p>
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllRead}
                disabled={isMarkingAll}
                className="h-8 rounded-lg px-2 text-xs"
              >
                <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>

          {/* Body */}
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : notifications.length > 0 ? (
            <>
              <ScrollArea className="h-[360px]">
                <div className="divide-y divide-border">
                  {notifications.map((notification) => {
                    const createdDate = new Date(notification.createdAt);
                    const timeAgo = !isNaN(createdDate.getTime())
                      ? formatDistanceToNow(createdDate, { addSuffix: true })
                      : "";

                    return (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => handleNotificationClick(notification)}
                        className={cn(
                          "w-full px-4 py-3 text-left transition-colors hover:bg-muted/50",
                          !notification.isRead && "bg-primary/5"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={cn(
                              "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                              !notification.isRead
                                ? "bg-primary"
                                : "bg-transparent"
                            )}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={cn(
                                  "line-clamp-1 text-sm text-foreground",
                                  !notification.isRead && "font-semibold"
                                )}
                              >
                                {notification.title}
                              </p>
                              {timeAgo && (
                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                  {timeAgo}
                                </span>
                              )}
                            </div>
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {notification.message}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>

              <div className="border-t border-border p-2">
                <Button
                  variant="ghost"
                  onClick={handleViewAll}
                  className="w-full rounded-lg text-sm text-primary hover:text-primary"
                >
                  View all notifications
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <Bell className="mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                No notifications yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                We will notify you when cycle or wallet updates happen.
              </p>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <NotificationDetailModal
        notification={selectedNotification}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </>
  );
}
