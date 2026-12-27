import { prisma } from "../../config/prisma";
import { ConflictError, NotFoundError } from "../../utils/errors";
import type { CreateBankAccountInput } from "./bankAccount.validation";

const bankAccountSelect = {
  id: true,
  bankName: true,
  accountNumber: true,
  accountName: true,
  isDefault: true,
  createdAt: true,
} as const;

export default class BankAccountService {
  static async listMyBankAccounts(userId: string) {
    return prisma.bankAccount.findMany({
      where: { userId },
      select: bankAccountSelect,
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
  }

  static async addBankAccount(userId: string, input: CreateBankAccountInput) {
    return prisma.$transaction(async (tx) => {
      const existingCount = await tx.bankAccount.count({ where: { userId } });
      const shouldBeDefault = input.isDefault === true || existingCount === 0;

      if (shouldBeDefault) {
        await tx.bankAccount.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const account = await tx.bankAccount.upsert({
        where: {
          userId_accountNumber: {
            userId,
            accountNumber: input.accountNumber,
          },
        },
        create: {
          userId,
          bankName: input.bankName,
          accountNumber: input.accountNumber,
          accountName: input.accountName,
          isDefault: shouldBeDefault,
        },
        update: {
          bankName: input.bankName,
          accountName: input.accountName,
          ...(shouldBeDefault ? { isDefault: true } : {}),
        },
        select: bankAccountSelect,
      });

      return account;
    });
  }

  static async setDefaultBankAccount(userId: string, bankAccountId: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.bankAccount.findFirst({
        where: { id: bankAccountId, userId },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundError("Bank account not found");
      }

      await tx.bankAccount.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.bankAccount.update({
        where: { id: bankAccountId },
        data: { isDefault: true },
        select: bankAccountSelect,
      });
    });
  }

  static async deleteBankAccount(userId: string, bankAccountId: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.bankAccount.findFirst({
        where: { id: bankAccountId, userId },
        select: { id: true, isDefault: true },
      });

      if (!existing) {
        throw new NotFoundError("Bank account not found");
      }

      const [disbursementCount, emergencyCount] = await Promise.all([
        tx.disbursementRequest.count({ where: { bankAccountId } }),
        tx.emergencyDisbursementRequest.count({ where: { bankAccountId } }),
      ]);

      if (disbursementCount > 0 || emergencyCount > 0) {
        throw new ConflictError(
          "Cannot delete a bank account linked to existing withdrawal requests"
        );
      }

      // If this bank account was selected for auto-withdraw profit, disable auto-withdraw safely
      // so profit is never left with an unconfirmed destination.
      const pref = await tx.userPreference.findUnique({
        where: { userId },
        select: { autoWithdrawBankAccountId: true },
      });

      if (pref?.autoWithdrawBankAccountId === bankAccountId) {
        await tx.userPreference.update({
          where: { userId },
          data: {
            autoWithdrawProfit: false,
            autoWithdrawBankAccountId: null,
          },
        });
      }

      await tx.bankAccount.delete({ where: { id: bankAccountId } });

      if (existing.isDefault) {
        const nextAccount = await tx.bankAccount.findFirst({
          where: { userId },
          orderBy: { createdAt: "desc" },
          select: { id: true },
        });
        if (nextAccount) {
          await tx.bankAccount.update({
            where: { id: nextAccount.id },
            data: { isDefault: true },
          });
        }
      }

      return { deleted: true, id: bankAccountId };
    });
  }
}
