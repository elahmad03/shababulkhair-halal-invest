import { Router } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import {
  AuthenticatedRequest,
  authMiddleware,
  authorizeRoles,
} from "../../common/middleware/auth.middleware";
import { uploadDepositReceipt } from "../../config/receiptUpload";
import * as WalletController from "./wallet.controller";

const router = Router();

const manualDepositUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authReq = req as AuthenticatedRequest;
    return authReq.user?.userId || ipKeyGenerator(req.ip || "127.0.0.1");
  },
  message: {
    error: "Too many deposit proof submissions. Please wait a few minutes and try again.",
  },
});

// ==========================================
// MEMBER ROUTES (Protected)
// ==========================================

// GET /api/wallet/me - Get authenticated user's wallet
router.get(
  "/me",
  authMiddleware,
  WalletController.getMyWallet
);

// GET /api/wallet/summary - Get wallet summary with recent transactions
router.get(
  "/summary",
  authMiddleware,
  WalletController.getWalletSummary
);

// GET /api/wallet/deposit/bank-details - Get Lotus Bank manual transfer details
router.get(
  "/deposit/bank-details",
  authMiddleware,
  WalletController.getManualDepositBankDetails
);

// POST /api/wallet/deposit/manual - Submit manual deposit proof of payment
router.post(
  "/deposit/manual",
  authMiddleware,
  manualDepositUploadLimiter,
  uploadDepositReceipt.single("receipt"),
  WalletController.submitManualDeposit
);

// GET /api/wallet/deposits - List authenticated member's manual deposit proofs
router.get(
  "/deposits",
  authMiddleware,
  WalletController.listMyManualDeposits
);

// GET /api/wallet/deposits/:id/receipt - Stream receipt securely (owner or ADMIN only)
router.get(
  "/deposits/:id/receipt",
  authMiddleware,
  WalletController.getDepositReceipt
);

// POST /api/wallet/deposit/initialize - Legacy Paystack deposit endpoint
router.post(
  "/deposit/initialize",
  authMiddleware,
  WalletController.initializeDeposit
);

// POST /api/wallet/withdraw - Request withdrawal
router.post(
  "/withdraw",
  authMiddleware,
  WalletController.requestWithdrawal
);

// GET /api/wallet/transactions - Get transaction history
router.get(
  "/transactions",
  authMiddleware,
  WalletController.getTransactions
);
// GET /api/wallet/transactions/:reference/status - Poll deposit status
router.get(
  "/transactions/:reference/status",
  authMiddleware,
  WalletController.getTransactionStatus
);
// ==========================================
// ADMIN ROUTES (Protected + Role Check)
// ==========================================

// GET /api/wallet/admin/deposits - List manual deposit requests for review
router.get(
  "/admin/deposits",
  authMiddleware,
  authorizeRoles("ADMIN"),
  WalletController.listAdminManualDeposits
);

// POST /api/wallet/admin/deposits/:id/resolve - Approve or reject manual deposit
router.post(
  "/admin/deposits/:id/resolve",
  authMiddleware,
  authorizeRoles("ADMIN"),
  WalletController.resolveManualDeposit
);

// POST /api/wallet/admin/adjust - Admin manual wallet adjustment
router.post(
  "/admin/adjust",
  authMiddleware,
  authorizeRoles("ADMIN"),
  WalletController.adminAdjust
);

// GET /api/wallet/admin/withdrawals - List withdrawals with filters
router.get(
  "/admin/withdrawals",
  authMiddleware,
  authorizeRoles("ADMIN"),
  WalletController.listWithdrawals
);

// POST /api/wallet/admin/withdrawals/:id/resolve - Resolve withdrawal request
router.post(
  "/admin/withdrawals/:id/resolve",
  authMiddleware,
  authorizeRoles("ADMIN"),
  WalletController.resolveWithdrawal
);

// GET /api/wallet/admin/:userId - Get user's wallet as admin
// NOTE: Keep parameterized :userId route after static /admin/* routes so it doesn't shadow /admin/withdrawals.
router.get(
  "/admin/:userId",
  authMiddleware,
  authorizeRoles("ADMIN"),
  WalletController.getAdminWallet
);

export default router;