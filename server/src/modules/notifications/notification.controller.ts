import { Response } from "express";
import { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { successResponse } from "../../utils/response";
import { BadRequestError } from "../../utils/errors";
import NotificationService from "./notification.service";
import PushService from "../../services/push.service";
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  pushSubscribeSchema,
  pushUnsubscribeSchema,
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

export const getVapidPublicKey = catchAsync(
  async (_req: AuthenticatedRequest, res: Response) => {
    res.status(200).json(
      successResponse(
        {
          publicKey: PushService.getPublicKey(),
          enabled: PushService.isEnabled(),
        },
        "Push configuration retrieved"
      )
    );
  }
);

export const subscribePush = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = pushSubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError("Invalid push subscription payload");
    }

    const userAgent =
      typeof req.headers["user-agent"] === "string"
        ? req.headers["user-agent"].slice(0, 300)
        : undefined;

    const subscription = await PushService.subscribe(
      req.user!.userId,
      parsed.data,
      userAgent
    );

    res.status(201).json(
      successResponse(
        { subscribed: true, id: subscription.id },
        "Push notifications enabled"
      )
    );
  }
);

export const unsubscribePush = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = pushUnsubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError("Invalid push endpoint");
    }

    const data = await PushService.unsubscribe(
      req.user!.userId,
      parsed.data.endpoint
    );
    res
      .status(200)
      .json(successResponse(data, "Push notifications disabled"));
  }
);
