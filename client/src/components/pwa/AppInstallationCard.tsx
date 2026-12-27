"use client";

import { useState } from "react";
import { CheckCircle2, Download, Loader2, RefreshCw, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePwa } from "./PwaProvider";

export function AppInstallationCard() {
  const {
    canInstall,
    isInstalled,
    isIOS,
    updateAvailable,
    promptInstall,
    applyUpdate,
    checkForUpdate,
  } = usePwa();
  const [isChecking, setIsChecking] = useState(false);

  const handleCheckUpdate = async () => {
    setIsChecking(true);
    try {
      const found = await checkForUpdate();
      if (!found) {
        toast.info("App is up to date", {
          description: "You are running the latest version of Shababul Khair.",
        });
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Mobile &amp; Desktop App</CardTitle>
          </div>
          <Badge
            className={
              isInstalled
                ? "border-transparent bg-primary/10 text-primary"
                : "border-transparent bg-muted text-muted-foreground"
            }
          >
            {isInstalled ? "Installed" : "Browser Mode"}
          </Badge>
        </div>
        <CardDescription>
          Install Shababul Khair on your device for instant home-screen launch and
          a full-screen app experience.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            {isInstalled ? (
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span>Running as an installed app</span>
              </div>
            ) : canInstall ? (
              <p className="text-sm font-medium text-foreground">
                {isIOS
                  ? "Add to your iPhone or iPad Home Screen"
                  : "Ready to install on this device"}
              </p>
            ) : (
              <p className="text-sm font-medium text-foreground">
                Install from your browser menu
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {isInstalled
                ? "Check for application updates whenever new features are deployed."
                : canInstall
                  ? "Financial data stays live and secure—never cached offline across sessions."
                  : "Use your browser's Install App or Add to Home Screen option if not already installed."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {updateAvailable && (
              <Button
                type="button"
                size="sm"
                onClick={applyUpdate}
                className="rounded-lg"
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Update Now
              </Button>
            )}

            {canInstall && !isInstalled && (
              <Button
                type="button"
                size="sm"
                onClick={() => void promptInstall()}
                className="rounded-lg"
              >
                <Download className="mr-1.5 h-4 w-4" />
                Install App
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isChecking}
              onClick={() => void handleCheckUpdate()}
              className="rounded-lg"
            >
              {isChecking ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-1.5 h-4 w-4" />
              )}
              Check Updates
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
