"use client";

import { useState } from "react";
import { ExternalLink, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ImagePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src?: string;
  title: string;
  subtitle?: string;
}

export function ImagePreviewDialog({
  open,
  onOpenChange,
  src,
  title,
  subtitle,
}: ImagePreviewDialogProps) {
  const [zoomed, setZoomed] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setZoomed(false);
    }
    onOpenChange(nextOpen);
  };

  if (!src) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-4 py-3 sm:px-6">
          <DialogTitle className="text-base">{title}</DialogTitle>
          {subtitle && (
            <DialogDescription className="text-xs">{subtitle}</DialogDescription>
          )}
        </DialogHeader>

        <div className="flex max-h-[70vh] min-h-[260px] items-center justify-center overflow-auto bg-muted/40 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={title}
            onClick={() => setZoomed((z) => !z)}
            className={
              zoomed
                ? "max-w-none cursor-zoom-out rounded-lg border border-border object-contain shadow-sm"
                : "max-h-[64vh] w-auto max-w-full cursor-zoom-in rounded-lg border border-border object-contain shadow-sm"
            }
          />
        </div>

        <DialogFooter className="flex-row items-center justify-between border-t border-border px-4 py-3 sm:justify-between sm:px-6">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoomed((z) => !z)}
            className="rounded-lg"
          >
            {zoomed ? (
              <>
                <ZoomOut className="mr-1.5 h-4 w-4" />
                Fit to view
              </>
            ) : (
              <>
                <ZoomIn className="mr-1.5 h-4 w-4" />
                Zoom in
              </>
            )}
          </Button>

          <Button asChild variant="outline" size="sm" className="rounded-lg">
            <a href={src} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 h-4 w-4" />
              Open original
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
