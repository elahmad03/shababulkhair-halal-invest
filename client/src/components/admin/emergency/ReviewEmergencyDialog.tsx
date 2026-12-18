"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Loader2,
  Phone,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/utils";
import {
  useResolveEmergencyRequestMutation,
  type AdminEmergencyRecord,
} from "@/store/modules/emergency";
import { EmergencyStatusBadge } from "@/components/user/emergency";

interface ReviewEmergencyDialogProps {
  request: AdminEmergencyRecord;
  isOpen: boolean;
  onClose: () => void;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function getErrorMessage(error: unknown) {
  const apiErr = error as { data?: { message?: string }; message?: string };
  return apiErr?.data?.message || (error instanceof Error ? error.message : "Please try again");
}

export function ReviewEmergencyDialog({
  request,
  isOpen,
  onClose,
}: ReviewEmergencyDialogProps) {
  const [resolveRequest, { isLoading }] = useResolveEmergencyRequestMutation();
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [adminNote, setAdminNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const handleApprove = async () => {
    try {
      await resolveRequest({
        id: request.id,
        body: {
          status: "APPROVED",
          ...(adminNote.trim() ? { adminNotes: adminNote.trim() } : {}),
        },
      }).unwrap();

      toast.success("Emergency request approved", {
        description: `${request.userName}'s request for ${formatCurrency(request.amountKobo)} has been approved.`,
      });
      onClose();
    } catch (err) {
      toast.error("Failed to approve emergency request", {
        description: getErrorMessage(err),
      });
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error("Please provide a rejection reason");
      return;
    }

    try {
      await resolveRequest({
        id: request.id,
        body: {
          status: "REJECTED",
          rejectionReason: rejectionReason.trim(),
        },
      }).unwrap();

      toast.success("Emergency request rejected", {
        description: `${request.userName} has been notified.`,
      });
      setShowRejectForm(false);
      setRejectionReason("");
      onClose();
    } catch (err) {
      toast.error("Failed to reject emergency request", {
        description: getErrorMessage(err),
      });
    }
  };

  const handleStatusUpdate = async (nextStatus: "TRANSFERRED" | "COMPLETED") => {
    try {
      await resolveRequest({
        id: request.id,
        body: { status: nextStatus },
      }).unwrap();

      toast.success(
        nextStatus === "TRANSFERRED"
          ? "Marked as transferred"
          : "Marked as completed",
        {
          description: `${request.userName}'s emergency payout of ${formatCurrency(request.amountKobo)} was updated.`,
        }
      );
      onClose();
    } catch (err) {
      toast.error(`Failed to mark as ${nextStatus.toLowerCase()}`, {
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-xl font-bold">
              Review Emergency Request
            </DialogTitle>
            <EmergencyStatusBadge status={request.status} />
          </div>
          <DialogDescription>
            Submitted {formatDate(request.requestedAt)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Card className="space-y-3 rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <User className="h-4 w-4 text-primary" />
              Member Details
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Full Name</p>
                <p className="text-sm font-medium text-foreground">{request.userName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="text-sm font-medium text-foreground">{request.userEmail}</p>
              </div>
              {request.userPhone && (
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p className="flex items-center gap-1 font-mono text-sm text-foreground">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    {request.userPhone}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">Requested Amount</p>
                <p className="font-mono text-lg font-bold text-primary">
                  {formatCurrency(request.amountKobo)}
                </p>
              </div>
            </div>
          </Card>

          <Card className="space-y-2 rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <AlertTriangle className="h-4 w-4 text-primary" />
              Stated Emergency Reason
            </div>
            <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm leading-relaxed text-foreground">
              {request.reason}
            </p>
          </Card>

          <Card className="space-y-3 rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Building2 className="h-4 w-4 text-primary" />
              Destination Bank Account
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Bank</p>
                <p className="text-sm font-medium text-foreground">{request.bankName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Account Number</p>
                <p className="flex items-center gap-1 font-mono text-sm font-medium text-foreground">
                  <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                  {request.accountNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Account Name</p>
                <p className="text-sm font-medium text-foreground">{request.accountName}</p>
              </div>
            </div>
          </Card>

          {(request.approvedByName || request.processedAt || request.rejectionReason || request.adminNote) && (
            <Card className="space-y-2 rounded-xl p-4 text-sm">
              {request.approvedByName && (
                <p className="text-xs text-muted-foreground">
                  Reviewed by <span className="font-medium text-foreground">{request.approvedByName}</span>
                  {request.processedAt ? ` on ${formatDate(request.processedAt)}` : ""}
                </p>
              )}
              {request.rejectionReason && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <span className="font-semibold">Rejection reason:</span> {request.rejectionReason}
                </div>
              )}
              {!request.rejectionReason && request.adminNote && (
                <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Admin note:</span> {request.adminNote}
                </div>
              )}
            </Card>
          )}

          {request.status === "PENDING" && !showRejectForm && (
            <div className="space-y-2">
              <Label htmlFor="admin-emergency-note">Admin Note (Optional for Approval)</Label>
              <Textarea
                id="admin-emergency-note"
                rows={2}
                placeholder="Optional internal or member-visible approval note..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                disabled={isLoading}
                className="rounded-lg"
              />
            </div>
          )}

          {request.status === "PENDING" && showRejectForm && (
            <div className="space-y-2">
              <Label htmlFor="admin-emergency-reject">Rejection Reason (Required)</Label>
              <Textarea
                id="admin-emergency-reject"
                rows={3}
                placeholder="Explain why this emergency request cannot be approved..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                disabled={isLoading}
                className="rounded-lg"
              />
            </div>
          )}
        </div>

        <Separator />

        <DialogFooter className="gap-2 sm:justify-between">
          {request.status === "PENDING" && !showRejectForm && (
            <>
              <Button
                type="button"
                variant="destructive"
                className="rounded-lg"
                onClick={() => setShowRejectForm(true)}
                disabled={isLoading}
              >
                <XCircle className="mr-2 h-4 w-4" />
                Reject
              </Button>
              <Button
                type="button"
                className="rounded-lg"
                onClick={handleApprove}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                )}
                Approve &amp; Deduct Funds
              </Button>
            </>
          )}

          {request.status === "PENDING" && showRejectForm && (
            <>
              <Button
                type="button"
                variant="outline"
                className="rounded-lg"
                onClick={() => setShowRejectForm(false)}
                disabled={isLoading}
              >
                Back
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="rounded-lg"
                onClick={handleReject}
                disabled={isLoading}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Rejection
              </Button>
            </>
          )}

          {request.status === "APPROVED" && (
            <Button
              type="button"
              className="ml-auto rounded-lg"
              onClick={() => handleStatusUpdate("TRANSFERRED")}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <DollarSign className="mr-2 h-4 w-4" />
              )}
              Mark as Transferred
            </Button>
          )}

          {request.status === "TRANSFERRED" && (
            <Button
              type="button"
              className="ml-auto rounded-lg"
              onClick={() => handleStatusUpdate("COMPLETED")}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Mark as Completed
            </Button>
          )}

          {(request.status === "COMPLETED" || request.status === "REJECTED") && (
            <Button
              type="button"
              variant="outline"
              className="ml-auto rounded-lg"
              onClick={onClose}
            >
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
