import { z } from "zod";

export const updateUserStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  role: z.string().trim().optional(),
  status: z.string().trim().optional(),
  kycStatus: z.string().trim().optional(),
  isEmailVerified: z.enum(["true", "false"]).optional(),
  sortBy: z.enum(["createdAt", "name", "email"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});

const nameRegex = /^[a-zA-Z\s'-]+$/;

export const editUserSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(nameRegex, "First name cannot contain formula characters or invalid symbols")
    .optional(),
  lastName: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(nameRegex, "Last name cannot contain formula characters or invalid symbols")
    .optional(),
  email: z.string().email().optional(),
  phoneNumber: z.string().optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "DECEASED"]).optional(),
  isEmailVerified: z.boolean().optional(),
  // KYC fields matching database schema
  streetAddress: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  stateRegion: z.string().optional(),
  state: z.string().optional(),
  countryCode: z.string().optional(),
  country: z.string().optional(),
  dateOfBirth: z.string().optional(),
  governmentIdType: z.string().optional(),
  idType: z.string().optional(),
  nextOfKinName: z.string().optional(),
  nextOfKinRelationship: z.string().optional(),
  nextOfKinPhone: z.string().optional(),
  kycStatus: z.enum(["NOT_SUBMITTED", "PENDING_REVIEW", "VERIFIED", "REJECTED"]).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided for edit",
});

export const createUserSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "First name must be at least 2 characters")
    .max(50, "First name cannot exceed 50 characters")
    .regex(nameRegex, "First name cannot contain numbers, special symbols, or formula characters"),
  lastName: z
    .string()
    .trim()
    .min(2, "Last name must be at least 2 characters")
    .max(50, "Last name cannot exceed 50 characters")
    .regex(nameRegex, "Last name cannot contain numbers, special symbols, or formula characters"),
  email: z.string().trim().email("Invalid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phoneNumber: z
    .string()
    .trim()
    .min(7, "Phone number must be at least 7 digits")
    .max(20, "Phone number cannot exceed 20 characters"),
  role: z.enum(["MEMBER", "COMMITTEE"]).optional().default("MEMBER"),
  isEmailVerified: z.boolean().optional().default(false),
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type EditUserInput = z.infer<typeof editUserSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
