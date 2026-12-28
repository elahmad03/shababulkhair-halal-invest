import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const notificationIdParamSchema = z.object({
  id: z.string().uuid("Invalid notification ID"),
});

export const pushSubscribeSchema = z.object({
  endpoint: z
    .string()
    .url("Invalid push subscription endpoint")
    .max(2000, "Push endpoint too long")
    .refine(
      (url) => url.startsWith("https://"),
      "Push subscription endpoint must use HTTPS"
    ),
  keys: z.object({
    p256dh: z.string().min(1, "Missing p256dh key").max(512),
    auth: z.string().min(1, "Missing auth key").max(512),
  }),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().url("Invalid push subscription endpoint").max(2000),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
export type PushSubscribeInput = z.infer<typeof pushSubscribeSchema>;
