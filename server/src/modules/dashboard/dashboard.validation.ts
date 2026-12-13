import { z } from "zod";

export const recentActivitiesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type RecentActivitiesQuery = z.infer<typeof recentActivitiesQuerySchema>;
