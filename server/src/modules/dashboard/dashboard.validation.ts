import { z } from "zod";

export const recentActivitiesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const analyticsQuerySchema = z.object({
  range: z.enum(["30d", "90d", "12m", "all"]).default("12m"),
  cycleId: z.string().uuid().optional(),
});

export type RecentActivitiesQuery = z.infer<typeof recentActivitiesQuerySchema>;
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
