"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Eye,
  Landmark,
  Loader2,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  useResolveManualDepositMutation,
  type AdminManualDepositRecord,
} from "@/store/modules/wallet/walletApi";
import { formatCurrency } from "@/lib/utils";
import { ReceiptPreviewDialog } from "@/components/user/wallet/ReceiptPreviewDialog";

interface ReviewDepositDialogProps {
  deposit: AdminManualDepositRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const err = error as {
      data?: { message?: string; error?: string };
      message?: string;
    };
    if (err.data?.message) return err.data.message;
    if (err.data?.error) return err.data.error;
    if (err.message) return err.message;
  }
  return "Please try again.";
}

export function ReviewDepositDialog({
  deposit,
  open,
  onOpenChange,
}: ReviewDepositDialogProps) {
  const [resolveDeposit, { isLoading: isResolving }] =
    useResolveManualDepositMutation();
  const [mode, setMode] = useState<"default" | "confirm-approve" | "reject">(
    "default"
  );
  const [rejectionReason, setRejectionReason] = useState("");
  const [receiptOpen, setReceiptOpen] = useState(false);

  if (!deposit) return null;

  const resetAndClose = () => {
    setMode("default");
    setRejectionReason("");
    onOpenChange(false);
  };

  const handleApprove = async () => {
    try {
      await resolveDeposit({
        id: deposit.id,
        body: { status: "APPROVED" },
      }).unwrap();

      toast.success("Deposit approved", {
        description: `${formatCurrency(deposit.amountKobo)} has been credited to ${deposit.userName}'s wallet.`,
      });
      resetAndClose();
    } catch (err) {
      toast.error("Approval failed", { description: getErrorMessage(err) });
    }
  };

  const handleReject = async () => {
    const trimmed = rejectionReason.trim();
    if (trimmed.length < 3) {
      toast.error("Rejection reason required", {
        description: "Please enter a clear reason (at least 3 characters).",
      });
      return;
    }

    try {
      await resolveDeposit({
        id: deposit.id,
        body: {
          status: "REJECTED",
          rejectionReason: trimmed,
        },
      }).unwrap();

      toast.success("Deposit rejected", {
        description: `${deposit.userName} has been notified via email, in-app, and mobile push.`,
      });
      resetAndClose();
    } catch (err) {
      toast.error("Rejection failed", { description: getErrorMessage(err) });
    }
  };

  const formattedDate = new Intl.DateTimeFormat("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(deposit.createdAt));

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            setMode("default");
            setRejectionReason("");
          }
          onOpenChange(next);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-primary" />
              Verify Manual Deposit
            </DialogTitle>
            <DialogDescription>
              Confirm this transfer in {deposit.bankName} ({deposit.accountNumber})
              before crediting the member&apos;s wallet.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <Card className="p-4 rounded-xl space-y-3 bg-muted/30">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{deposit.userName}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{deposit.userEmail}</p>
                  {deposit.userPhone && (
                    <p className="text-xs text-muted-foreground">{deposit.userPhone}</p>
                  )}
                </div>

                <Badge
                  className={
                    deposit.status === "APPROVED"
                      ? "border-transparent bg-primary/10 text-primary"
                      : deposit.status === "REJECTED"
                        ? "border-transparent bg-destructive/10 text-destructive"
                        : "border-transparent bg-secondary text-secondary-foreground"
                  }
                >
                  {deposit.status}
                </Badge>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-3 text-xs">
                {deposit.transactionRef && (
                  <div className="col-span-2">
                    <p className="text-muted-foreground">Transaction Reference</p>
                    <p className="font-mono text-sm font-semibold text-foreground mt-0.5">
                      {deposit.transactionRef}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-muted-foreground">Submitted Amount</p>
                  <p className="font-mono text-lg font-bold text-foreground mt-0.5">
                    {formatCurrency(deposit.amountKobo)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Submitted On</p>
                  <p className="font-medium text-foreground mt-1">{formattedDate}</p>
                </div>

                {deposit.senderName && (
                  <div>
                    <p className="text-muted-foreground">Sender Name</p>
                    <p className="font-medium text-foreground mt-0.5">
                      {deposit.senderName}
                    </p>
                  </div>
                )}

                {deposit.transferReference && (
                  <div>
                    <p className="text-muted-foreground">Transfer Ref</p>
                    <p className="font-mono font-medium text-foreground mt-0.5">
                      {deposit.transferReference}
                    </p>
                  </div>
                )}

                <div className="col-span-2">
                  <p className="text-muted-foreground">Destination Account</p>
                  <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-primary" />
                    {deposit.bankName} — {deposit.accountNumber} ({deposit.accountName})
                  </p>
                </div>
              </div>
            </Card>

            <Button
              type="button"
              variant="outline"
              onClick={() => setReceiptOpen(true)}
              className="w-full rounded-lg"
            >
              <Eye className="mr-2 h-4 w-4" />
              View Payment Receipt ({deposit.receiptOriginalName})
            </Button>

            {deposit.status === "REJECTED" && deposit.rejectionReason && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <p className="font-semibold">Rejection Reason</p>
                <p className="mt-1">{deposit.rejectionReason}</p>
              </div>
            )}

            {deposit.status === "PENDING" && mode === "confirm-approve" && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-foreground">
                  <AlertCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <p>
                    This will immediately credit{" "}
                    <span className="font-mono font-bold">
                      {formatCurrency(deposit.amountKobo)}
                    </span>{" "}
                    to <strong>{deposit.userName}</strong>&apos;s wallet and notify them
                    via email, in-app alert, and mobile push.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isResolving}
                    onClick={() => setMode("default")}
                    className="rounded-lg"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isResolving}
                    onClick={() => void handleApprove()}
                    className="flex-1 rounded-lg"
                  >
                    {isResolving && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Confirm Approve &amp; Credit
                  </Button>
                </div>
              </div>
            )}

            {deposit.status === "PENDING" && mode === "reject" && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="deposit-reject-reason">
                    Rejection Reason (sent to user)
                  </Label>
                  <Textarea
                    id="deposit-reject-reason"
                    placeholder="e.g., Transfer not received in Lotus Bank, or receipt amount does not match."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    disabled={isResolving}
                    rows={3}
                    className="rounded-lg bg-background"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isResolving}
                    onClick={() => setMode("default")}
                    className="rounded-lg"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isResolving}
                    onClick={() => void handleReject()}
                    className="flex-1 rounded-lg"
                  >
                    {isResolving && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Confirm Rejection
                  </Button>
                </div>
              </div>
            )}
          </div>

          {deposit.status === "PENDING" && mode === "default" && (
            <DialogFooter className="flex-col sm:flex-row gap-2 mt-2">
              <Button
                type="button"
                variant="destructive"
                onClick={() => setMode("reject")}
                disabled={isResolving}
                className="rounded-lg sm:flex-1"
              >
                <XCircle className="mr-2 h-4 w-4" />
                Reject with Reason
              </Button>
              <Button
                type="button"
                onClick={() => setMode("confirm-approve")}
                disabled={isResolving}
                className="rounded-lg sm:flex-1"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Approve &amp; Credit
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <ReceiptPreviewDialog
        depositId={deposit.id}
        fileName={deposit.receiptOriginalName}
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
      />
    </>
  );
}
