import { z } from "zod";

const MINIMUM_DEPOSIT_NGN = 10_000;
const MAXIMUM_DEPOSIT_NGN = 1_000_000_000;

export const initializeDepositSchema = z.object({
  amountNaira: z.number()
    .min(MINIMUM_DEPOSIT_NGN, `Minimum deposit is ₦${MINIMUM_DEPOSIT_NGN}`),
});

export const submitManualDepositSchema = z.object({
  amountNaira: z.coerce
    .number({ message: "Please enter a valid deposit amount" })
    .finite("Amount must be a finite number")
    .min(MINIMUM_DEPOSIT_NGN, `Minimum deposit is ₦${MINIMUM_DEPOSIT_NGN.toLocaleString("en-NG")}`)
    .max(MAXIMUM_DEPOSIT_NGN, "Amount exceeds single deposit limit"),
  senderName: z
    .string()
    .trim()
    .max(150, "Sender name cannot exceed 150 characters")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  transferReference: z
    .string()
    .trim()
    .max(150, "Transfer reference cannot exceed 150 characters")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const depositIdParamSchema = z.object({
  id: z.string().uuid("Invalid deposit ID"),
});

export const listManualDepositsSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),
  limit: z.coerce.number().int().min(1, "Limit must be at least 1").max(100, "Limit cannot exceed 100").default(20),
});

export const resolveManualDepositSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]),
    rejectionReason: z
      .string()
      .trim()
      .max(1000, "Rejection reason cannot exceed 1000 characters")
      .optional(),
    adminNote: z
      .string()
      .trim()
      .max(1000, "Admin note cannot exceed 1000 characters")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.status === "REJECTED") {
        const reason = data.rejectionReason?.trim() || data.adminNote?.trim();
        return Boolean(reason && reason.length >= 3);
      }
      return true;
    },
    {
      message: "Please provide a clear rejection reason (at least 3 characters)",
      path: ["rejectionReason"],
    }
  );

export const withdrawSchema = z.object({
  amountKobo: z.coerce.number()
    .int("Amount must be a whole number (in kobo)")
    .positive("Amount must be greater than zero"),
  disbursementType: z.enum(["WALLET_BALANCE", "PROFIT_ONLY", "FULL_DIVESTMENT"]).default("WALLET_BALANCE"),
  bankAccountId: z.string().uuid("Invalid bank account ID").optional(),
  bankName: z.string().trim().min(1, "Bank name is required").optional(),
  accountNumber: z.string().trim().min(1, "Account number is required").max(20, "Account number cannot exceed 20 characters").optional(),
  accountName: z.string().trim().min(1, "Account name is required").optional(),
  relatedCycleId: z.string().uuid().optional().nullable(),
}).refine(
  (data) => Boolean(data.bankAccountId) || (Boolean(data.bankName) && Boolean(data.accountNumber) && Boolean(data.accountName)),
  {
    message: "Please provide a bank account ID or full bank account details",
    path: ["bankAccountId"],
  }
);

export const adminAdjustSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  amountKobo: z.number()
    .int("Amount must be a whole number (in kobo)")
    .refine(n => n !== 0, "Amount cannot be zero"),
  narration: z.string().min(1, "Narration is required"),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),
  limit: z.coerce.number().int().min(1, "Limit must be at least 1").max(100, "Limit cannot exceed 100").default(20),
});

export const listWithdrawalsSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "TRANSFERRED", "COMPLETED", "PROCESSED", "REJECTED"]).optional(),
  page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),
  limit: z.coerce.number().int().min(1, "Limit must be at least 1").max(100, "Limit cannot exceed 100").default(20),
});

export const resolveWithdrawalSchema = z.object({
  status: z.enum(["APPROVED", "TRANSFERRED", "COMPLETED", "REJECTED"]),
  adminNotes: z.string().trim().optional(),
  rejectionReason: z.string().trim().optional(),
}).refine((data) => {
  const note = data.adminNotes || data.rejectionReason;
  if (data.status === "REJECTED" && (!note || note.trim() === "")) {
    return false;
  }
  return true;
}, { 
  message: "Admin notes are required when rejecting a withdrawal",
  path: ["adminNotes"]
});

export type InitializeDepositInput = z.infer<typeof initializeDepositSchema>;
export type SubmitManualDepositInput = z.infer<typeof submitManualDepositSchema>;
export type ListManualDepositsInput = z.infer<typeof listManualDepositsSchema>;
export type ResolveManualDepositInput = z.infer<typeof resolveManualDepositSchema>;
export type WithdrawInput = z.infer<typeof withdrawSchema>;
export type AdminAdjustInput = z.infer<typeof adminAdjustSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type ListWithdrawalsInput = z.infer<typeof listWithdrawalsSchema>;
export type ResolveWithdrawalInput = z.infer<typeof resolveWithdrawalSchema>;