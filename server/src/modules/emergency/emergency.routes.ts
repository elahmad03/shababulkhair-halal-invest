import { Router } from "express";
import { authMiddleware, authorizeRoles } from "../../common/middleware/auth.middleware";
import * as EmergencyController from "./emergency.controller";

const router = Router();

router.use(authMiddleware);

// Member routes
router.get("/my-requests", EmergencyController.listMyRequests);
router.post("/", EmergencyController.createRequest);

// Admin routes
const adminOnly = authorizeRoles("ADMIN");
router.get("/admin/requests", adminOnly, EmergencyController.listAdminRequests);
router.post("/admin/requests/:id/resolve", adminOnly, EmergencyController.resolveRequest);

export default router;
