import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import * as NotificationController from "./notification.controller";

const router = Router();

router.use(authMiddleware);

router.get("/", NotificationController.listNotifications);
router.get("/unread-count", NotificationController.getUnreadCount);
router.get("/push/vapid-public-key", NotificationController.getVapidPublicKey);
router.post("/push/subscribe", NotificationController.subscribePush);
router.post("/push/unsubscribe", NotificationController.unsubscribePush);
router.patch("/read-all", NotificationController.markAllAsRead);
router.patch("/:id/read", NotificationController.markAsRead);

export default router;
