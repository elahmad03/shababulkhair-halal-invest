import { Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { successResponse } from "../../utils/response";
import { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import BankAccountService from "./bankAccount.service";
import {
  bankAccountIdParamSchema,
  createBankAccountSchema,
} from "./bankAccount.validation";

export const listMyBankAccounts = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const accounts = await BankAccountService.listMyBankAccounts(userId);
    res.status(200).json(successResponse(accounts, "Bank accounts retrieved"));
  }
);

export const addBankAccount = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const input = createBankAccountSchema.parse(req.body);
    const account = await BankAccountService.addBankAccount(userId, input);
    res.status(201).json(successResponse(account, "Bank account saved"));
  }
);

export const setDefaultBankAccount = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const { id } = bankAccountIdParamSchema.parse(req.params);
    const account = await BankAccountService.setDefaultBankAccount(userId, id);
    res.status(200).json(successResponse(account, "Default bank account updated"));
  }
);

export const deleteBankAccount = catchAsync(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.userId;
    const { id } = bankAccountIdParamSchema.parse(req.params);
    const result = await BankAccountService.deleteBankAccount(userId, id);
    res.status(200).json(successResponse(result, "Bank account deleted"));
  }
);
