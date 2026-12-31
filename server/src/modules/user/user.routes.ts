import { Router } from "express";
import { authMiddleware, authorizeRoles } from "../../common/middleware/auth.middleware";
import * as UserController from "./user.controller";
import * as PreferenceController from "./preference.controller";
import * as BankAccountController from "./bankAccount.controller";

const router = Router();

// All user routes require authentication
router.use(authMiddleware);

// ── Admin Routes ──────────────────────────────────────────────────────────────

// POST /admin/users - Admin register a new user
router.post("/admin/users", authorizeRoles("ADMIN"), UserController.createUser);

// GET /admin/users - List all users with pagination
router.get("/admin/users", authorizeRoles("ADMIN"), UserController.listUsers);

// GET /admin/users/:id - Get single user details
router.get("/admin/users/:id", authorizeRoles("ADMIN"), UserController.getUserDetail);

// PATCH /admin/users/:id - Admin edit any user field (writes UserEditLog)
router.patch("/admin/users/:id", authorizeRoles("ADMIN"), UserController.editUser);

// GET /admin/users/:id/kyc - Get user's KYC profile
router.get("/admin/users/:id/kyc", authorizeRoles("ADMIN"), UserController.getUserKyc);

// PATCH /admin/users/:id/status - Update user account status
router.patch("/admin/users/:id/status", authorizeRoles("ADMIN"), UserController.updateUserStatus);

// GET /admin/users/:id/investments - Get user's investments
router.get("/admin/users/:id/investments", authorizeRoles("ADMIN"), UserController.getUserInvestments);

// GET /admin/users/:id/transactions - Get user's transactions
router.get("/admin/users/:id/transactions", authorizeRoles("ADMIN"), UserController.getUserTransactions);

// ── Member Routes (Self) ──────────────────────────────────────────────────────

// GET /me - Get authenticated user's profile
router.get("/me", UserController.getMe);

// GET /me/preferences - Get user's investment preferences
router.get("/me/preferences", PreferenceController.getMyPreferences);

// PUT /me/preferences - Update user's investment preferences
router.put("/me/preferences", PreferenceController.updateMyPreferences);

// GET /me/bank-accounts - List user's saved bank accounts
router.get("/me/bank-accounts", BankAccountController.listMyBankAccounts);

// POST /me/bank-accounts - Add or update a saved bank account
router.post("/me/bank-accounts", BankAccountController.addBankAccount);

// PATCH /me/bank-accounts/:id/default - Mark a bank account as default
router.patch("/me/bank-accounts/:id/default", BankAccountController.setDefaultBankAccount);

// DELETE /me/bank-accounts/:id - Delete a saved bank account
router.delete("/me/bank-accounts/:id", BankAccountController.deleteBankAccount);

export default router;
