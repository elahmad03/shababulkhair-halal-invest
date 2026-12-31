import { Router } from "express";
import {
  authMiddleware,
  authorizeRoles,
} from "../../common/middleware/auth.middleware";
import {
  getAdminCurrentCycle,
  getAdminKpi,
  getAdminPendingTasks,
  getAdminPlatformAnalytics,
  getAdminRecentActivities,
  getAdminWalletSnapshot,
  getMemberDashboard,
} from "./dashboard.controller";

export const memberDashboardRoutes = Router();
memberDashboardRoutes.get("/member", authMiddleware, getMemberDashboard);

export const adminDashboardRoutes = Router();
adminDashboardRoutes.use(authMiddleware, authorizeRoles("ADMIN"));
adminDashboardRoutes.get("/kpi", getAdminKpi);
adminDashboardRoutes.get("/current-cycle", getAdminCurrentCycle);
adminDashboardRoutes.get("/recent-activities", getAdminRecentActivities);
adminDashboardRoutes.get("/pending-tasks", getAdminPendingTasks);
adminDashboardRoutes.get("/wallet-snapshot", getAdminWalletSnapshot);
adminDashboardRoutes.get("/analytics", getAdminPlatformAnalytics);
