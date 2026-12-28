"use client";

import { Bell, BellOff, CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePushNotifications } from "@/hooks/usePushNotifications";

export function PushNotificationCard() {
  const {
    isSupported,
    iosRequiresInstall,
    serverPushEnabled,
    vapidLoading,
    permission,
    isSubscribed,
    isBusy,
    enablePush,
    disablePush,
  } = usePushNotifications();

  const handleEnable = async () => {
    const res = await enablePush();
    if (res.ok) {
      toast.success("Mobile push notifications enabled", {
        description:
          "You will receive instant alerts for deposit approvals, rejections, and updates.",
      });
    } else if (res.message) {
      toast.error("Could not enable notifications", { description: res.message });
    }
  };

  const handleDisable = async () => {
    const res = await disablePush();
    if (res.ok) {
      toast.info("Mobile push notifications disabled on this device.");
    } else if (res.message) {
      toast.error("Action failed", { description: res.message });
    }
  };

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Mobile Push Notifications</CardTitle>
          </div>
          <Badge
            className={
              isSubscribed
                ? "border-transparent bg-primary/10 text-primary"
                : permission === "denied"
                  ? "border-transparent bg-destructive/10 text-destructive"
                  : "border-transparent bg-muted text-muted-foreground"
            }
          >
            {isSubscribed
              ? "Active"
              : permission === "denied"
                ? "Blocked"
                : "Off"}
          </Badge>
        </div>
        <CardDescription>
          Receive instant alerts directly on your phone for deposit verification
          results, even when the app is closed.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            {iosRequiresInstall ? (
              <>
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Smartphone className="h-4 w-4 text-muted-foreground" />
                  <span>Install app on iPhone first</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Tap Share → Add to Home Screen in Safari, then open the installed
                  app to enable mobile notifications.
                </p>
              </>
            ) : !isSupported ? (
              <p className="text-xs text-muted-foreground">
                This browser does not support Web Push notifications.
              </p>
            ) : permission === "denied" ? (
              <p className="text-xs text-destructive">
                Notifications are blocked in your browser settings. Allow
                notifications for this site to receive mobile alerts.
              </p>
            ) : isSubscribed ? (
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span>Mobile alerts are active on this device</span>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Turn on push notifications alongside email and in-app alerts.
              </p>
            )}
          </div>

          {!iosRequiresInstall && isSupported && permission !== "denied" && (
            <div className="shrink-0">
              {isSubscribed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void handleDisable()}
                  className="rounded-lg"
                >
                  {isBusy ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <BellOff className="mr-1.5 h-4 w-4" />
                  )}
                  Disable
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={isBusy || vapidLoading || !serverPushEnabled}
                  onClick={() => void handleEnable()}
                  className="rounded-lg"
                >
                  {isBusy ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Bell className="mr-1.5 h-4 w-4" />
                  )}
                  Enable Notifications
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
