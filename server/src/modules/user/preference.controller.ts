import { Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { successResponse } from "../../utils/response";
import { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import PreferenceService from "./preference.service";
import { updatePreferenceSchema } from "./preference.validation";

// GET /api/v1/users/me/preferences
export const getMyPreferences = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const prefs = await PreferenceService.getPreferences(userId);
    res.status(200).json(successResponse(prefs, "Preferences retrieved"));
  }
);

// PUT /api/v1/users/me/preferences
export const updateMyPreferences = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const input = updatePreferenceSchema.parse(req.body);
    const prefs = await PreferenceService.updatePreferences(userId, input);

    let message = "Preferences updated";
    if (input.autoWithdrawProfit !== undefined && input.autoReinvest === undefined) {
      message = prefs.autoWithdrawProfit
        ? "Auto-withdraw profit enabled — your distributed cycle profit will be submitted for admin withdrawal approval"
        : "Auto-withdraw profit disabled — your distributed profit will remain in your wallet";
    } else if (input.autoReinvest !== undefined && input.autoWithdrawProfit === undefined) {
      message = prefs.autoReinvest
        ? "Auto-invest enabled — your wallet balance will be automatically invested in the next open cycle"
        : "Auto-invest disabled — your funds will remain in your wallet after each cycle";
    }

    res.status(200).json(successResponse(prefs, message));
  }
);
