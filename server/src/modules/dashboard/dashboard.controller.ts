import { Response } from "express";
import { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { successResponse } from "../../utils/response";
import DashboardService from "./dashboard.service";
import {
  analyticsQuerySchema,
  recentActivitiesQuerySchema,
} from "./dashboard.validation";

export const getMemberDashboard = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const data = await DashboardService.getMemberDashboard(req.user!.userId);
    res
      .status(200)
      .json(successResponse(data, "Member dashboard retrieved successfully"));
  }
);

export const getAdminKpi = catchAsync(
  async (_req: AuthenticatedRequest, res: Response) => {
    const data = await DashboardService.getAdminKpi();
    res
      .status(200)
      .json(successResponse(data, "Dashboard KPIs retrieved successfully"));
  }
);

export const getAdminCurrentCycle = catchAsync(
  async (_req: AuthenticatedRequest, res: Response) => {
    const data = await DashboardService.getAdminCurrentCycle();
    res
      .status(200)
      .json(successResponse(data, "Current cycle retrieved successfully"));
  }
);

export const getAdminRecentActivities = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = recentActivitiesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const data = await DashboardService.getAdminRecentActivities(
      parsed.data.limit
    );
    res
      .status(200)
      .json(successResponse(data, "Recent activities retrieved successfully"));
  }
);

export const getAdminPendingTasks = catchAsync(
  async (_req: AuthenticatedRequest, res: Response) => {
    const data = await DashboardService.getAdminPendingTasks();
    res
      .status(200)
      .json(successResponse(data, "Pending tasks retrieved successfully"));
  }
);

export const getAdminWalletSnapshot = catchAsync(
  async (_req: AuthenticatedRequest, res: Response) => {
    const data = await DashboardService.getAdminWalletSnapshot();
    res
      .status(200)
      .json(successResponse(data, "Wallet snapshot retrieved successfully"));
  }
);

export const getAdminPlatformAnalytics = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = analyticsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const data = await DashboardService.getPlatformAnalytics(parsed.data);
    res
      .status(200)
      .json(successResponse(data, "Platform analytics retrieved successfully"));
  }
);
