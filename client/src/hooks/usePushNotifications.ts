"use client";

import { useCallback, useEffect, useState } from "react";
import {
  useGetVapidPublicKeyQuery,
  useSubscribePushMutation,
  useUnsubscribePushMutation,
} from "@/store/modules/notification/notificationApi";
import { usePwa } from "@/components/pwa/PwaProvider";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const { isIOS, isInstalled } = usePwa();
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const { data: vapidResponse, isLoading: vapidLoading } =
    useGetVapidPublicKeyQuery();
  const [subscribePush] = useSubscribePushMutation();
  const [unsubscribePush] = useUnsubscribePushMutation();

  const vapidPublicKey = vapidResponse?.data?.publicKey || "";
  const serverPushEnabled = Boolean(vapidResponse?.data?.enabled && vapidPublicKey);
  const iosRequiresInstall = isIOS && !isInstalled;

  const refreshSubscriptionState = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setIsSupported(false);
      return;
    }

    setIsSupported(true);
    setPermission(Notification.permission);

    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      setIsSubscribed(Boolean(existing));
    } catch {
      setIsSubscribed(false);
    }
  }, []);

  useEffect(() => {
    void refreshSubscriptionState();
  }, [refreshSubscriptionState]);

  const enablePush = useCallback(async (): Promise<{
    ok: boolean;
    message?: string;
  }> => {
    if (!isSupported) {
      return {
        ok: false,
        message: iosRequiresInstall
          ? "Add Shababul Khair to your iPhone Home Screen first to receive mobile notifications."
          : "Push notifications are not supported in this browser.",
      };
    }

    if (!serverPushEnabled) {
      return {
        ok: false,
        message: "Mobile push service is not configured on the server yet.",
      };
    }

    setIsBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== "granted") {
        return {
          ok: false,
          message:
            result === "denied"
              ? "Notifications are blocked in your browser settings."
              : "Notification permission was dismissed.",
        };
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      await subscribePush({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      }).unwrap();

      setIsSubscribed(true);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not enable mobile notifications.";
      return { ok: false, message: msg };
    } finally {
      setIsBusy(false);
    }
  }, [
    iosRequiresInstall,
    isSupported,
    serverPushEnabled,
    subscribePush,
    vapidPublicKey,
  ]);

  const disablePush = useCallback(async (): Promise<{
    ok: boolean;
    message?: string;
  }> => {
    setIsBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        const endpoint = existing.endpoint;
        await existing.unsubscribe();
        await unsubscribePush({ endpoint }).unwrap();
      }
      setIsSubscribed(false);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not disable mobile notifications.";
      return { ok: false, message: msg };
    } finally {
      setIsBusy(false);
    }
  }, [unsubscribePush]);

  return {
    isSupported,
    iosRequiresInstall,
    serverPushEnabled,
    vapidLoading,
    permission,
    isSubscribed,
    isBusy,
    enablePush,
    disablePush,
  };
}
