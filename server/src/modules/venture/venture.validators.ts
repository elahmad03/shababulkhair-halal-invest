import { z } from "zod";

const uuidParam = z.uuid({ error: "Invalid ID format" });

// ── Create ────────────────────────────────────────────────────────────────────

export const createVentureSchema = z.object({
  cycleId: uuidParam,

  companyName: z
    .string()
    .min(2, { error: "Company name must be at least 2 characters" })
    .max(200, { error: "Company name too long" })
    .trim(),

  businessDescription: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Please describe what the company sells or does"
          : "Business description must be a string",
    })
    .min(2, { error: "Please describe what the company sells (at least 2 characters)" })
    .max(500, { error: "Description cannot exceed 500 characters" })
    .trim(),

  allocatedAmountNaira: z
    .number({ 
      error: (issue) => issue.input === undefined ? "Allocated amount is required" : "Allocated amount must be a number" 
    })
    .positive({ error: "Allocated amount must be positive" })
    .max(1_000_000_000, { error: "Allocated amount too large" }),

  expectedProfitNaira: z
    .number({ 
      error: (issue) => issue.input === undefined ? "Expected profit is required" : "Expected profit must be a number" 
    })
    .nonnegative({ error: "Expected profit cannot be negative" })
    .max(1_000_000_000, { error: "Expected profit too large" }),

  managedById: uuidParam,
});

// ── Update ────────────────────────────────────────────────────────────────────

export const updateVentureSchema = z.object({
  companyName: z
    .string()
    .min(2)
    .max(200)
    .trim()
    .optional(),

  businessDescription: z
    .string()
    .min(2)
    .max(500)
    .trim()
    .optional(),

  expectedProfitNaira: z
    .number()
    .nonnegative({ error: "Expected profit cannot be negative" })
    .max(1_000_000_000)
    .optional(),

  managedById: uuidParam.optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { error: "At least one field must be provided for update" }
);

// ── Record profit ─────────────────────────────────────────────────────────────

export const recordProfitSchema = z.object({
  profitRealizedNaira: z
    .number({ 
      error: (issue) => issue.input === undefined ? "Profit amount is required" : "Profit amount must be a number" 
    })
    .nonnegative({ error: "Profit cannot be negative" })
    .max(1_000_000_000, { error: "Amount too large" }),
});

// ── Agreement Receipt ────────────────────────────────────────────────────────

export const uploadReceiptSchema = z.object({
  agreementReceiptUrl: z.string().url({ error: "Invalid receipt URL format" }),
});

// ── Venture Profit Entries (Committee / Admin) ────────────────────────────────

export const createProfitEntrySchema = z.object({
  amountNaira: z.number().positive().optional(),
  amountKobo: z.coerce.number().positive().optional(),
  note: z.string().optional(),
}).refine((data) => data.amountNaira !== undefined || data.amountKobo !== undefined, {
  message: "Either amountNaira or amountKobo is required",
});

export const updateProfitEntrySchema = z.object({
  amountNaira: z.number().positive().optional(),
  amountKobo: z.coerce.number().positive().optional(),
  note: z.string().optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided for update",
});

// ── Inferred types ────────────────────────────────────────────────────────────

export type CreateVentureInput        = z.infer<typeof createVentureSchema>;
export type UpdateVentureInput        = z.infer<typeof updateVentureSchema>;
export type RecordProfitInput         = z.infer<typeof recordProfitSchema>;
export type UploadReceiptInput        = z.infer<typeof uploadReceiptSchema>;
export type CreateProfitEntryInput    = z.infer<typeof createProfitEntrySchema>;
export type UpdateProfitEntryInput    = z.infer<typeof updateProfitEntrySchema>;