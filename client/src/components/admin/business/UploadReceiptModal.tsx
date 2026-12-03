"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  useLazyGetReceiptUploadSignatureQuery,
  useUploadAgreementReceiptMutation,
} from "@/store/modules/venture/ventureApi";
import type { Venture } from "@/store/modules/venture/venture.types";
import { uploadToCloudinary } from "@/lib/cloudinaryUpload";
import { cn } from "@/lib/utils";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

interface UploadReceiptModalProps {
  venture: Venture | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const UploadReceiptModal = ({
  venture,
  open,
  onOpenChange,
  onSuccess,
}: UploadReceiptModalProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [getUploadSignature] = useLazyGetReceiptUploadSignatureQuery();
  const [uploadReceipt, { isLoading: isSaving }] = useUploadAgreementReceiptMutation();

  useEffect(() => {
    if (!selectedFile || selectedFile.type === "application/pdf") {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  useEffect(() => {
    if (!open) {
      setSelectedFile(null);
      setProgress(0);
      setIsUploading(false);
      setError(null);
    }
  }, [open, venture?.id]);

  if (!venture) return null;

  const isBusy = isUploading || isSaving;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setError("Only JPG, PNG, WebP, or PDF files are allowed.");
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("File size cannot exceed 10 MB.");
      setSelectedFile(null);
      return;
    }

    setError(null);
    setProgress(0);
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a receipt file to upload.");
      return;
    }

    setError(null);
    setIsUploading(true);
    setProgress(0);

    try {
      const sigResponse = await getUploadSignature(venture.id).unwrap();
      const uploaded = await uploadToCloudinary(
        selectedFile,
        sigResponse.data,
        (percent) => setProgress(percent),
        "auto"
      );

      await uploadReceipt({
        ventureId: venture.id,
        agreementReceiptUrl: uploaded.secure_url,
      }).unwrap();

      toast.success("Agreement receipt uploaded successfully");
      setSelectedFile(null);
      setProgress(0);
      onOpenChange(false);
      onSuccess?.();
    } catch (err: unknown) {
      const msg =
        err &&
        typeof err === "object" &&
        "data" in err &&
        err.data &&
        typeof err.data === "object" &&
        "message" in err.data
          ? String((err.data as { message: unknown }).message)
          : err instanceof Error
          ? err.message
          : "Failed to upload agreement receipt";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isBusy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Agreement Receipt</DialogTitle>
              <DialogDescription>{venture.companyName}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {venture.agreementReceiptUrl && (
          <div className="rounded-lg border border-border p-3 bg-muted/40 text-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-xs font-medium">
                Current Receipt on File
              </span>
              <a
                href={venture.agreementReceiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline text-xs flex items-center gap-1 font-medium"
              >
                View Document <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            {venture.agreementUploadedAt && (
              <p className="text-xs text-muted-foreground">
                Uploaded:{" "}
                {new Date(venture.agreementUploadedAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
                {venture.agreementUploadedBy &&
                  ` by ${venture.agreementUploadedBy.firstName} ${venture.agreementUploadedBy.lastName}`}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 py-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            disabled={isBusy}
            className="sr-only"
            aria-label="Choose agreement receipt file"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className={cn(
              "w-full rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
              selectedFile
                ? "border-primary/50 bg-primary/5"
                : error
                ? "border-destructive/50 bg-destructive/5"
                : "border-border hover:border-primary/40 hover:bg-muted/30"
            )}
          >
            {previewUrl ? (
              <div className="space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Selected receipt preview"
                  className="mx-auto max-h-40 rounded-lg border border-border object-contain"
                />
                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate max-w-[220px] font-medium text-foreground">
                    {selectedFile?.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary">
                    <RefreshCw className="h-3 w-3" /> Change file
                  </span>
                </div>
              </div>
            ) : selectedFile ? (
              <div className="flex flex-col items-center gap-2">
                <FileText className="h-8 w-8 text-primary" />
                <p className="text-sm font-medium text-foreground truncate max-w-full">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Click to change file
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {venture.agreementReceiptUrl
                      ? "Click to choose a replacement receipt"
                      : "Click to select receipt file"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    JPG, PNG, WebP, or PDF up to 10 MB
                  </p>
                </div>
              </div>
            )}
          </button>

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Uploading receipt...</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isBusy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy || !selectedFile} className="gap-1.5">
              {isBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isUploading ? "Uploading..." : "Saving..."}
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  {venture.agreementReceiptUrl ? "Replace Receipt" : "Upload Receipt"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default UploadReceiptModal;
