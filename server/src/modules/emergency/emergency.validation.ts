import { z } from "zod";

export const createEmergencyRequestSchema = z
  .object({
    amountKobo: z.coerce
      .number()
      .int("Amount must be a whole number (in kobo)")
      .positive("Amount must be greater than zero"),
    reason: z
      .string()
      .trim()
      .min(10, "Please provide a detailed reason (at least 10 characters)")
      .max(1000, "Reason cannot exceed 1000 characters"),
    bankAccountId: z.string().uuid("Invalid bank account ID").optional(),
    bankName: z.string().trim().min(1, "Bank name is required").optional(),
    accountNumber: z
      .string()
      .trim()
      .min(10, "Account number must be at least 10 digits")
      .max(20, "Account number cannot exceed 20 characters")
      .optional(),
    accountName: z.string().trim().min(1, "Account name is required").optional(),
  })
  .refine(
    (data) =>
      Boolean(data.bankAccountId) ||
      (Boolean(data.bankName) && Boolean(data.accountNumber) && Boolean(data.accountName)),
    {
      message: "Please provide a saved bank account or complete bank account details",
      path: ["bankAccountId"],
    }
  );

export const listEmergencyRequestsSchema = z.object({
  status: z
    .enum(["PENDING", "APPROVED", "TRANSFERRED", "COMPLETED", "PROCESSED", "REJECTED"])
    .optional(),
  page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(20),
});

export const resolveEmergencyRequestSchema = z
  .object({
    status: z.enum(["APPROVED", "TRANSFERRED", "COMPLETED", "REJECTED"]),
    adminNotes: z.string().trim().optional(),
    rejectionReason: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      const note = data.adminNotes || data.rejectionReason;
      if (data.status === "REJECTED" && (!note || note.trim() === "")) {
        return false;
      }
      return true;
    },
    {
      message: "A rejection reason is required when rejecting an emergency request",
      path: ["rejectionReason"],
    }
  );

export type CreateEmergencyRequestInput = z.infer<typeof createEmergencyRequestSchema>;
export type ListEmergencyRequestsInput = z.infer<typeof listEmergencyRequestsSchema>;
export type ResolveEmergencyRequestInput = z.infer<typeof resolveEmergencyRequestSchema>;
