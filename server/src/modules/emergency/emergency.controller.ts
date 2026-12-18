import { Response } from "express";
import { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { catchAsync } from "../../utils/catchAsync";
import { successResponse } from "../../utils/response";
import EmergencyService from "./emergency.service";
import {
  createEmergencyRequestSchema,
  listEmergencyRequestsSchema,
  resolveEmergencyRequestSchema,
} from "./emergency.validation";
import { paginationSchema } from "../wallet/wallet.validation";

export const listMyRequests = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const { page, limit } = paginationSchema.parse(req.query);
    const result = await EmergencyService.listMyRequests(userId, page, limit);
    res
      .status(200)
      .json(successResponse(result, "Emergency requests retrieved successfully"));
  }
);

export const createRequest = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const data = createEmergencyRequestSchema.parse(req.body);
    const result = await EmergencyService.createRequest(userId, data);
    res
      .status(201)
      .json(successResponse(result, "Emergency request submitted successfully"));
  }
);

export const listAdminRequests = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const { status, page, limit } = listEmergencyRequestsSchema.parse(req.query);
    const result = await EmergencyService.listAdminRequests(status, page, limit);
    res
      .status(200)
      .json(successResponse(result, "Emergency requests retrieved successfully"));
  }
);

export const resolveRequest = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const adminId = req.user!.userId;
    const input = resolveEmergencyRequestSchema.parse(req.body);
    const result = await EmergencyService.resolveRequest(id, adminId, input);
    res
      .status(200)
      .json(
        successResponse(
          result,
          `Emergency request ${input.status.toLowerCase()} successfully`
        )
      );
  }
);
