import { z } from "zod";

export const createBankAccountSchema = z.object({
  bankName: z
    .string()
    .trim()
    .min(2, "Bank name must be at least 2 characters")
    .max(100, "Bank name cannot exceed 100 characters"),
  accountNumber: z
    .string()
    .trim()
    .min(10, "Account number must be at least 10 digits")
    .max(20, "Account number cannot exceed 20 characters")
    .regex(/^[0-9]+$/, "Account number must contain digits only"),
  accountName: z
    .string()
    .trim()
    .min(2, "Account name must be at least 2 characters")
    .max(120, "Account name cannot exceed 120 characters"),
  isDefault: z.boolean().optional(),
});

export const bankAccountIdParamSchema = z.object({
  id: z.string().uuid("Invalid bank account ID"),
});

export type CreateBankAccountInput = z.infer<typeof createBankAccountSchema>;
