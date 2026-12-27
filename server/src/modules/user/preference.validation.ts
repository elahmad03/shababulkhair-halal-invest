import { z } from "zod";

export const updatePreferenceSchema = z
  .object({
    autoReinvest: z.boolean().optional(),
    autoWithdrawProfit: z.boolean().optional(),
    autoWithdrawBankAccountId: z
      .string()
      .uuid("Invalid bank account ID")
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      data.autoReinvest !== undefined ||
      data.autoWithdrawProfit !== undefined ||
      data.autoWithdrawBankAccountId !== undefined,
    {
      message: "At least one preference field must be provided",
    }
  );

export type UpdatePreferenceInput = z.infer<typeof updatePreferenceSchema>;
