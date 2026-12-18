"use client";

import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowRight, Bell, CheckCircle2, Clock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { NotificationItem } from "@/store/modules/notification";

interface NotificationDetailModalProps {
  notification: NotificationItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NotificationDetailModal({
  notification,
  open,
  onOpenChange,
}: NotificationDetailModalProps) {
  const router = useRouter();

  if (!notification) return null;

  const createdDate = new Date(notification.createdAt);
  const hasValidDate = !isNaN(createdDate.getTime());

  const handleNavigate = () => {
    if (!notification.link) return;
    onOpenChange(false);
    router.push(notification.link);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl sm:max-w-md">
        <DialogHeader className="space-y-3">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <Bell className="h-4 w-4 text-primary" />
              </div>
              <Badge
                variant={notification.isRead ? "secondary" : "default"}
                className="rounded-md"
              >
                {notification.isRead ? (
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Read
                  </span>
                ) : (
                  "New"
                )}
              </Badge>
            </div>
            {hasValidDate && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {formatDistanceToNow(createdDate, { addSuffix: true })}
              </span>
            )}
          </div>

          <DialogTitle className="text-left text-lg font-bold leading-snug">
            {notification.title}
          </DialogTitle>
          {hasValidDate && (
            <DialogDescription className="text-left text-xs">
              {format(createdDate, "PPP 'at' p")}
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="rounded-lg border border-border bg-muted/30 p-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {notification.message}
          </p>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full rounded-lg sm:w-auto"
          >
            Close
          </Button>
          {notification.link && (
            <Button
              onClick={handleNavigate}
              className="w-full rounded-lg sm:w-auto"
            >
              View Details
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
