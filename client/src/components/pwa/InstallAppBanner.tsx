"use client";

import Image from "next/image";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePwa } from "./PwaProvider";

export function InstallAppBanner() {
  const { canInstall, isInstalled, isBannerDismissed, promptInstall, dismissBanner } =
    usePwa();

  if (!canInstall || isInstalled || isBannerDismissed) {
    return null;
  }

  return (
    <aside
      aria-label="Install application"
      className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md md:left-auto md:right-6 md:bottom-6"
    >
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-card-foreground shadow-lg">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background p-1.5">
          <Image
            src="/icons/icon-192x192.png"
            alt="Shababul Khair"
            width={28}
            height={28}
            className="object-contain"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            Install Shababul Khair
          </p>
          <p className="truncate text-xs text-muted-foreground">
            Quick home-screen access to cycles &amp; wallet
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => void promptInstall()}
          className="shrink-0 rounded-lg"
        >
          <Download className="mr-1.5 h-4 w-4" />
          Install
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Dismiss install prompt"
          onClick={dismissBanner}
          className="h-8 w-8 shrink-0 rounded-lg text-muted-foreground"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </aside>
  );
}
