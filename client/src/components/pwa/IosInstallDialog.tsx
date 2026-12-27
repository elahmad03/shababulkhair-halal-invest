"use client";

import { CheckCircle2, PlusSquare, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface IosInstallDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IosInstallDialog({
  open,
  onOpenChange,
}: IosInstallDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Install Shababul Khair</DialogTitle>
          <DialogDescription>
            Add Shababul Khair to your iPhone or iPad Home Screen for full-screen
            access.
          </DialogDescription>
        </DialogHeader>

        <ol className="space-y-3 text-sm text-foreground">
          <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
            <Share className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="font-medium">1. Tap the Share button</p>
              <p className="text-xs text-muted-foreground">
                Open Safari&apos;s Share menu at the bottom or top of your screen.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
            <PlusSquare className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="font-medium">2. Select &ldquo;Add to Home Screen&rdquo;</p>
              <p className="text-xs text-muted-foreground">
                Scroll down the share sheet and tap Add to Home Screen.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="font-medium">3. Tap &ldquo;Add&rdquo;</p>
              <p className="text-xs text-muted-foreground">
                Launch Shababul Khair directly from your Home Screen icon.
              </p>
            </div>
          </li>
        </ol>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full rounded-lg sm:w-auto"
          >
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
