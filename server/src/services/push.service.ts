import webpush from "web-push";
import { env } from "../config";
import { prisma } from "../config/prisma";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
}

let vapidConfigured = false;
let vapidWarningLogged = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;

  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    if (!vapidWarningLogged) {
      vapidWarningLogged = true;
      console.warn(
        "[PushService] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not configured; mobile web push skipped."
      );
    }
    return false;
  }

  webpush.setVapidDetails(
    env.VAPID_SUBJECT || "mailto:no-reply@shababulkhair.com",
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY
  );
  vapidConfigured = true;
  return true;
}

export class PushService {
  static isEnabled(): boolean {
    return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
  }

  static getPublicKey(): string {
    return env.VAPID_PUBLIC_KEY || "";
  }

  static async subscribe(
    userId: string,
    subscription: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    },
    userAgent?: string
  ) {
    return prisma.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      create: {
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: userAgent ?? null,
      },
      update: {
        userId,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: userAgent ?? null,
      },
    });
  }

  static async unsubscribe(userId: string, endpoint: string) {
    const result = await prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
    return { removed: result.count };
  }

  /**
   * Deliver a Web Push notification to all active PWA subscriptions for a user.
   * Never throws — cleans up expired/410 subscriptions automatically.
   */
  static async sendToUser(
    userId: string,
    payload: PushNotificationPayload
  ): Promise<void> {
    if (!ensureVapidConfigured()) return;

    try {
      const subscriptions = await prisma.pushSubscription.findMany({
        where: { userId },
      });

      if (subscriptions.length === 0) return;

      const serialized = JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/user/notifications",
      });

      const staleIds: string[] = [];

      await Promise.allSettled(
        subscriptions.map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: {
                  p256dh: sub.p256dh,
                  auth: sub.auth,
                },
              },
              serialized
            );
          } catch (err: unknown) {
            const statusCode =
              typeof err === "object" &&
              err !== null &&
              "statusCode" in err
                ? (err as { statusCode?: number }).statusCode
                : undefined;

            if (statusCode === 404 || statusCode === 410) {
              staleIds.push(sub.id);
            } else {
              console.error(
                `[PushService] Failed push to subscription ${sub.id}:`,
                err
              );
            }
          }
        })
      );

      if (staleIds.length > 0) {
        await prisma.pushSubscription.deleteMany({
          where: { id: { in: staleIds } },
        });
      }
    } catch (err) {
      console.error(`[PushService] sendToUser(${userId}) error:`, err);
    }
  }

  /**
   * Notify all active ADMIN users via Web Push.
   */
  static async sendToAdmins(payload: PushNotificationPayload): Promise<void> {
    if (!ensureVapidConfigured()) return;

    try {
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN", status: "ACTIVE" },
        select: { id: true },
      });

      await Promise.allSettled(
        admins.map((admin) => this.sendToUser(admin.id, payload))
      );
    } catch (err) {
      console.error("[PushService] sendToAdmins error:", err);
    }
  }
}

export default PushService;
