/**
 * preference.service.ts
 *
 * Manages UserPreference — autoReinvest and autoWithdrawProfit flags plus
 * the destination bank account for automatic profit withdrawals.
 */

import { prisma } from "../../config/prisma";
import { BadRequestError, NotFoundError } from "../../utils/errors";
import type { UpdatePreferenceInput } from "./preference.validation";

const preferenceSelect = {
  autoReinvest: true,
  autoWithdrawProfit: true,
  autoWithdrawBankAccountId: true,
  autoWithdrawBankAccount: {
    select: {
      id: true,
      bankName: true,
      accountNumber: true,
      accountName: true,
      isDefault: true,
    },
  },
} as const;

export default class PreferenceService {
  /**
   * Get the user's preference record.
   * Returns sensible defaults (both false) if no record exists yet.
   */
  static async getPreferences(userId: string) {
    const pref = await prisma.userPreference.findUnique({
      where: { userId },
      select: preferenceSelect,
    });

    return (
      pref ?? {
        autoReinvest: false,
        autoWithdrawProfit: false,
        autoWithdrawBankAccountId: null,
        autoWithdrawBankAccount: null,
      }
    );
  }

  /**
   * Upsert the user's preference record.
   * Enforces that enabling autoWithdrawProfit requires a saved bank account.
   */
  static async updatePreferences(userId: string, input: UpdatePreferenceInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.userPreference.findUnique({
        where: { userId },
        select: {
          autoReinvest: true,
          autoWithdrawProfit: true,
          autoWithdrawBankAccountId: true,
        },
      });

      const nextAutoReinvest = input.autoReinvest ?? existing?.autoReinvest ?? false;
      const nextAutoWithdrawProfit =
        input.autoWithdrawProfit ?? existing?.autoWithdrawProfit ?? false;

      let nextBankAccountId: string | null =
        input.autoWithdrawBankAccountId !== undefined
          ? input.autoWithdrawBankAccountId
          : (existing?.autoWithdrawBankAccountId ?? null);

      if (nextBankAccountId) {
        const ownedBank = await tx.bankAccount.findFirst({
          where: { id: nextBankAccountId, userId },
          select: { id: true },
        });
        if (!ownedBank) {
          throw new NotFoundError("Selected bank account was not found");
        }
      }

      if (nextAutoWithdrawProfit) {
        if (!nextBankAccountId) {
          const fallbackBank = await tx.bankAccount.findFirst({
            where: { userId },
            orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
            select: { id: true },
          });

          if (!fallbackBank) {
            throw new BadRequestError(
              "Please add a bank account before enabling auto-withdraw profit"
            );
          }
          nextBankAccountId = fallbackBank.id;
        }
      }

      return tx.userPreference.upsert({
        where: { userId },
        create: {
          userId,
          autoReinvest: nextAutoReinvest,
          autoWithdrawProfit: nextAutoWithdrawProfit,
          autoWithdrawBankAccountId: nextBankAccountId,
        },
        update: {
          autoReinvest: nextAutoReinvest,
          autoWithdrawProfit: nextAutoWithdrawProfit,
          autoWithdrawBankAccountId: nextBankAccountId,
        },
        select: preferenceSelect,
      });
    });
  }
}
