import { Response } from "express";
import { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { successResponse } from "../../utils/response";
import { BadRequestError } from "../../utils/errors";
import NotificationService from "./notification.service";
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notification.validation";

export const listNotifications = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = listNotificationsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new BadRequestError("Invalid notification query parameters");
    }

    const data = await NotificationService.listForUser(
      req.user!.userId,
      parsed.data
    );
    res
      .status(200)
      .json(successResponse(data, "Notifications retrieved successfully"));
  }
);

export const getUnreadCount = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const data = await NotificationService.getUnreadCount(req.user!.userId);
    res
      .status(200)
      .json(successResponse(data, "Unread count retrieved successfully"));
  }
);

export const markAsRead = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = notificationIdParamSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new BadRequestError("Invalid notification ID");
    }

    const notification = await NotificationService.markAsRead(
      req.user!.userId,
      parsed.data.id
    );
    res
      .status(200)
      .json(successResponse({ notification }, "Notification marked as read"));
  }
);

export const markAllAsRead = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const data = await NotificationService.markAllAsRead(req.user!.userId);
    res
      .status(200)
      .json(successResponse(data, "All notifications marked as read"));
  }
);
