"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Landmark,
  Loader2,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  useGetManualDepositBankDetailsQuery,
  useSubmitManualDepositMutation,
} from "@/store/modules/wallet/walletApi";
import { useGetMyKycQuery } from "@/store/modules/kyc/kycApi";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { formatCurrency } from "@/lib/utils";

type DepositStep = "bank-details" | "upload-proof" | "submitted";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function getApiErrorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const record = err as {
      data?: { message?: string; error?: string };
      message?: string;
    };
    if (record.data?.message) return record.data.message;
    if (record.data?.error) return record.data.error;
    if (record.message) return record.message;
  }
  return "Could not submit proof of payment. Please try again.";
}

export default function DepositModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [step, setStep] = useState<DepositStep>("bank-details");
  const [copied, setCopied] = useState(false);
  const [amount, setAmount] = useState("");
  const [senderName, setSenderName] = useState("");
  const [transferReference, setTransferReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submittedAmountKobo, setSubmittedAmountKobo] = useState<string>("0");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: bankRes, isLoading: bankLoading } =
    useGetManualDepositBankDetailsQuery(undefined, { skip: !open });
  const { data: kycRes } = useGetMyKycQuery(undefined, { skip: !open });
  const [submitManualDeposit, { isLoading: isSubmitting }] =
    useSubmitManualDepositMutation();

  const {
    isSupported: pushSupported,
    serverPushEnabled,
    permission: pushPermission,
    isSubscribed: pushSubscribed,
    isBusy: pushBusy,
    enablePush,
  } = usePushNotifications();

  const bankDetails = bankRes?.data ?? {
    bankName: "Lotus Bank",
    accountNumber: "1011031441",
    accountName: "Shababulkhair Halal Investment Ltd",
    minimumDepositNaira: 10000,
    minimumDepositKobo: "1000000",
    maxFileSizeBytes: MAX_FILE_BYTES,
    allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES),
  };

  const kycStatus = kycRes?.data?.kycStatus;
  const isKycVerified = kycStatus === "VERIFIED";

  useEffect(() => {
    if (!open) {
      setStep("bank-details");
      setCopied(false);
      setAmount("");
      setSenderName("");
      setTransferReference("");
      setReceiptFile(null);
      setSubmittedAmountKobo("0");
      setSubmittedRef(null);
    }
  }, [open]);

  useEffect(() => {
    if (!receiptFile || !receiptFile.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(receiptFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [receiptFile]);

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(bankDetails.accountNumber);
      setCopied(true);
      toast.success("Account number copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy manually.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error("Invalid file format", {
        description: "Please upload a JPG, PNG, WebP image or PDF receipt.",
      });
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      toast.error("File too large", {
        description: "Receipt size must not exceed 5 MB.",
      });
      e.target.value = "";
      return;
    }

    setReceiptFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numAmount = Number(amount);
    if (
      !Number.isFinite(numAmount) ||
      numAmount < bankDetails.minimumDepositNaira
    ) {
      toast.error("Invalid Amount", {
        description: `Minimum deposit is ₦${bankDetails.minimumDepositNaira.toLocaleString("en-NG")}`,
      });
      return;
    }

    if (!receiptFile) {
      toast.error("Receipt Required", {
        description: "Please upload your payment receipt before submitting.",
      });
      return;
    }

    const formData = new FormData();
    formData.append("amountNaira", String(numAmount));
    if (senderName.trim()) formData.append("senderName", senderName.trim());
    if (transferReference.trim()) {
      formData.append("transferReference", transferReference.trim());
    }
    formData.append("receipt", receiptFile);

    try {
      const res = await submitManualDeposit(formData).unwrap();
      setSubmittedAmountKobo(res.data.amountKobo);
      setSubmittedRef(res.data.transactionRef ?? null);
      setStep("submitted");
      toast.success("Proof of payment submitted", {
        description: "Your deposit is pending verification by an administrator.",
      });
    } catch (err) {
      toast.error("Submission Failed", {
        description: getApiErrorMessage(err),
      });
    }
  };

  const handleEnableMobilePush = async () => {
    const res = await enablePush();
    if (res.ok) {
      toast.success("Mobile alerts enabled", {
        description: "We will notify your device as soon as your deposit is reviewed.",
      });
    } else if (res.message) {
      toast.error("Notification setup", { description: res.message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Landmark className="h-5 w-5 text-primary" />
            {step === "bank-details"
              ? "Fund Wallet via Bank Transfer"
              : step === "upload-proof"
                ? "Send Proof of Payment"
                : "Deposit Pending Verification"}
          </DialogTitle>
          <DialogDescription>
            {step === "bank-details"
              ? "Transfer your deposit into the official cooperative account below, then submit your payment receipt."
              : step === "upload-proof"
                ? "Enter the exact amount transferred and upload your bank receipt."
                : "Your payment proof has been received and queued for admin verification."}
          </DialogDescription>
        </DialogHeader>

        {kycRes && !isKycVerified && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">KYC verification is mandatory</p>
              <p>
                Your KYC must be verified before you can submit a deposit proof.
              </p>
              <Button asChild size="sm" variant="outline" className="h-7 mt-1 rounded-lg">
                <Link href="/user/onboarding/kyc" onClick={() => onOpenChange(false)}>
                  Complete KYC
                </Link>
              </Button>
            </div>
          </div>
        )}

        {step === "bank-details" && (
          <div className="space-y-4 mt-2">
            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Official Account Details
                </span>
                <Badge className="border-transparent bg-primary/10 text-primary">
                  Verified Account
                </Badge>
              </div>

              {bankLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading account details...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Bank Name</p>
                    <p className="text-sm font-semibold flex items-center gap-1.5 mt-0.5">
                      <Building2 className="h-4 w-4 text-primary" />
                      {bankDetails.bankName}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Account Number</p>
                      <p className="font-mono text-xl font-bold tracking-wider text-foreground">
                        {bankDetails.accountNumber}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyAccount()}
                      className="rounded-lg shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4 mr-1.5 text-primary" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 mr-1.5" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Account Name</p>
                    <p className="text-sm font-semibold mt-0.5">
                      {bankDetails.accountName}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">Before you continue:</p>
              <p>
                • Minimum deposit is{" "}
                <span className="font-semibold text-foreground">
                  ₦{bankDetails.minimumDepositNaira.toLocaleString("en-NG")}
                </span>
                .
              </p>
              <p>
                • Once you complete the transfer in your bank app, click{" "}
                <span className="font-semibold text-foreground">
                  Send Proof of Payment
                </span>{" "}
                below to upload your receipt.
              </p>
            </div>

            <Button
              type="button"
              className="w-full rounded-lg"
              disabled={Boolean(kycRes && !isKycVerified)}
              onClick={() => setStep("upload-proof")}
            >
              Send Proof of Payment
            </Button>
          </div>
        )}

        {step === "upload-proof" && (
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                {bankDetails.bankName} •{" "}
                <span className="font-mono font-semibold text-foreground">
                  {bankDetails.accountNumber}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setStep("bank-details")}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Account
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deposit-amount">Amount Transferred (₦)</Label>
              <Input
                id="deposit-amount"
                type="number"
                placeholder="e.g. 50000"
                min={bankDetails.minimumDepositNaira}
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={isSubmitting}
                className="rounded-lg"
                required
              />
              <p className="text-xs text-muted-foreground">
                Minimum ₦{bankDetails.minimumDepositNaira.toLocaleString("en-NG")}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sender-name">Sender Name (Optional)</Label>
                <Input
                  id="sender-name"
                  type="text"
                  placeholder="Account sender name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  disabled={isSubmitting}
                  maxLength={150}
                  className="rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="transfer-ref">Bank Reference (Optional)</Label>
                <Input
                  id="transfer-ref"
                  type="text"
                  placeholder="Session / Ref ID"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  disabled={isSubmitting}
                  maxLength={150}
                  className="rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receipt-upload">Payment Receipt</Label>
              <input
                ref={fileInputRef}
                id="receipt-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
                disabled={isSubmitting}
              />

              {!receiptFile ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 p-6 text-center transition hover:border-primary/60 hover:bg-muted/40"
                >
                  <Upload className="h-6 w-6 text-primary" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      Tap to upload payment receipt
                    </p>
                    <p className="text-xs text-muted-foreground">
                      JPG, PNG, WebP, or PDF (max 5 MB)
                    </p>
                  </div>
                </button>
              ) : (
                <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate text-xs font-medium">
                        {receiptFile.name}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => {
                        setReceiptFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="h-7 w-7 p-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  {previewUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={previewUrl}
                      alt="Receipt preview"
                      className="max-h-40 w-full rounded-lg border border-border object-contain bg-background"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("bank-details")}
                disabled={isSubmitting}
                className="rounded-lg"
              >
                Back
              </Button>
              <Button
                type="submit"
                className="flex-1 rounded-lg"
                disabled={isSubmitting || !receiptFile || (Boolean(kycRes) && !isKycVerified)}
              >
                {isSubmitting && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {isSubmitting ? "Submitting Proof..." : "Submit Proof of Payment"}
              </Button>
            </div>
          </form>
        )}

        {step === "submitted" && (
          <div className="space-y-4 mt-2">
            <div className="rounded-xl border border-border bg-muted/30 p-5 text-center space-y-2">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold">
                {formatCurrency(submittedAmountKobo)} Pending Verification
              </p>
              {submittedRef && (
                <p className="inline-block rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs font-medium text-foreground">
                  Ref: {submittedRef}
                </p>
              )}
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your wallet will be credited once an administrator verifies your
                transfer with {bankDetails.bankName}. You will be notified by email
                and in-app alert when approved or rejected.
              </p>
            </div>

            {pushSupported &&
              serverPushEnabled &&
              !pushSubscribed &&
              pushPermission !== "denied" && (
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <Bell className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-foreground">
                        Get instant mobile notification
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Enable mobile push alerts to get notified directly on your
                        phone as soon as admin approves or rejects this payment.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pushBusy}
                    onClick={() => void handleEnableMobilePush()}
                    className="w-full rounded-lg"
                  >
                    {pushBusy ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <Bell className="h-4 w-4 mr-1.5" />
                    )}
                    Enable Mobile Notifications
                  </Button>
                </div>
              )}

            <Button
              type="button"
              className="w-full rounded-lg"
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
