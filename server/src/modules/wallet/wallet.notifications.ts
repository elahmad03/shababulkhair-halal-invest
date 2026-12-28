import type { ReactElement } from "react";
import { render } from "@react-email/render";
import { env } from "../../config";
import { prisma } from "../../config/prisma";
import { transporter } from "../../config/mailer";
import PushService from "../../services/push.service";
import { DepositStatusEmail } from "../../../emails/DepositStatusEmail";

const FROM = '"Shababulkhair Halal Investment" <no-reply@shababulkhair.com>';

export interface ManualDepositResultNotificationPayload {
  userId: string;
  userEmail: string;
  userFirstName: string;
  depositId: string;
  transactionRef?: string | null;
  status: "APPROVED" | "REJECTED";
  amountKobo: bigint;
  bankName: string;
  accountNumber: string;
  rejectionReason?: string | null;
}

export interface NewManualDepositAdminPayload {
  depositId: string;
  transactionRef?: string | null;
  memberName: string;
  amountKobo: bigint;
}

function formatNairaFromKobo(amountKobo: bigint): string {
  const naira = Number(amountKobo) / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Dispatches In-App Notification + Email + Mobile PWA Web Push after
 * an admin approves or rejects a manual deposit.
 * Fire-and-forget: never throws so financial commits are never rolled back.
 */
export async function notifyManualDepositResult(
  payload: ManualDepositResultNotificationPayload
): Promise<void> {
  const formattedAmount = formatNairaFromKobo(payload.amountKobo);
  const amountNaira = Number(payload.amountKobo) / 100;
  const isApproved = payload.status === "APPROVED";

  const title = isApproved
    ? "Wallet Deposit Approved"
    : "Wallet Deposit Rejected";

  const refSuffix = payload.transactionRef
    ? ` (Ref: ${payload.transactionRef})`
    : "";

  const message = isApproved
    ? `Your deposit of ${formattedAmount}${refSuffix} to ${payload.bankName} has been verified and credited to your wallet.`
    : `Your deposit of ${formattedAmount}${refSuffix} was rejected. Reason: ${
        payload.rejectionReason || "Could not verify payment receipt."
      }`;

  const clientBase = env.ORIGIN_URL.replace(/\/$/, "");
  const walletUrl = `${clientBase}/user/wallet`;

  // 1. In-App Notification
  try {
    await prisma.notification.create({
      data: {
        userId: payload.userId,
        title,
        message,
        link: "/user/wallet",
      },
    });
  } catch (err) {
    console.error("[WalletNotifications] In-app notification failed:", err);
  }

  // 2. Email Notification
  try {
    const html = await render(
      DepositStatusEmail({
        memberFirstName: payload.userFirstName,
        status: payload.status,
        amountNaira,
        transactionRef: payload.transactionRef,
        bankName: payload.bankName,
        accountNumber: payload.accountNumber,
        rejectionReason: payload.rejectionReason,
        walletUrl,
      }) as ReactElement
    );

    await transporter.sendMail({
      from: FROM,
      to: payload.userEmail,
      subject: isApproved
        ? `Deposit Approved — ${formattedAmount}`
        : `Deposit Rejected — ${formattedAmount}`,
      html,
    });
  } catch (err) {
    console.error(
      `[WalletNotifications] Email notification failed for ${payload.userEmail}:`,
      err
    );
  }

  // 3. Mobile / Desktop PWA Push Notification
  try {
    await PushService.sendToUser(payload.userId, {
      title,
      body: message,
      url: "/user/wallet",
    });
  } catch (err) {
    console.error("[WalletNotifications] Web Push failed:", err);
  }
}

/**
 * Notifies active admins (In-App + PWA Push) when a member uploads a new receipt.
 */
export async function notifyAdminsNewManualDeposit(
  payload: NewManualDepositAdminPayload
): Promise<void> {
  const formattedAmount = formatNairaFromKobo(payload.amountKobo);
  const title = "New Deposit Proof Submitted";
  const refPart = payload.transactionRef ? ` [${payload.transactionRef}]` : "";
  const message = `${payload.memberName} submitted proof of payment for ${formattedAmount}${refPart}.`;

  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", status: "ACTIVE" },
      select: { id: true },
    });

    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          title,
          message,
          link: "/admin/deposits",
        })),
      });
    }
  } catch (err) {
    console.error("[WalletNotifications] Admin in-app notification failed:", err);
  }

  try {
    await PushService.sendToAdmins({
      title,
      body: message,
      url: "/admin/deposits",
    });
  } catch (err) {
    console.error("[WalletNotifications] Admin Web Push failed:", err);
  }
}
