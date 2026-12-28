"use client";

import { useEffect, useState } from "react";
import { Download, FileText, Loader2, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useFetchDepositReceiptMutation } from "@/store/modules/wallet/walletApi";

interface ReceiptPreviewDialogProps {
  depositId: string | null;
  fileName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReceiptPreviewDialog({
  depositId,
  fileName,
  open,
  onOpenChange,
}: ReceiptPreviewDialogProps) {
  const [fetchReceipt, { isLoading }] = useFetchDepositReceiptMutation();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;

    if (!open || !depositId) {
      setObjectUrl(null);
      setMimeType("");
      setErrorMsg(null);
      return;
    }

    setErrorMsg(null);
    setObjectUrl(null);

    fetchReceipt(depositId)
      .unwrap()
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.objectUrl);
          return;
        }
        currentUrl = res.objectUrl;
        setObjectUrl(res.objectUrl);
        setMimeType(res.mimeType);
      })
      .catch(() => {
        if (active) {
          setErrorMsg("Unable to load payment receipt. Please try again.");
        }
      });

    return () => {
      active = false;
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [open, depositId, fetchReceipt]);

  const isPdf = mimeType.toLowerCase().includes("pdf");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Payment Receipt
          </DialogTitle>
          <DialogDescription className="truncate">
            {fileName || "Uploaded bank transfer proof"}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 min-h-[260px] rounded-xl border border-border bg-muted/30 p-3 flex items-center justify-center">
          {isLoading ? (
            <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span>Loading secure receipt...</span>
            </div>
          ) : errorMsg ? (
            <div className="flex flex-col items-center gap-2 text-center text-sm text-destructive p-4">
              <AlertCircle className="h-6 w-6" />
              <span>{errorMsg}</span>
            </div>
          ) : objectUrl ? (
            isPdf ? (
              <iframe
                src={objectUrl}
                title="Payment Receipt PDF"
                className="h-[460px] w-full rounded-lg border border-border bg-background"
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={objectUrl}
                alt={fileName || "Payment receipt"}
                className="max-h-[480px] w-auto max-w-full rounded-lg object-contain"
              />
            )
          ) : null}
        </div>

        {objectUrl && (
          <div className="flex justify-end">
            <Button asChild variant="outline" size="sm" className="rounded-lg">
              <a href={objectUrl} download={fileName || "payment-receipt"}>
                <Download className="mr-2 h-4 w-4" />
                Download Receipt
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
