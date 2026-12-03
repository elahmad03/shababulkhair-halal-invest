"use client";

import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface PreferencesSettingsCardProps {
  autoReinvest: boolean;
  isLoading: boolean;
  isError: boolean;
  isSaving: boolean;
  onToggle: (nextValue: boolean) => void;
  onRetry: () => void;
}

export function PreferencesSettingsCard({
  autoReinvest,
  isLoading,
  isError,
  isSaving,
  onToggle,
  onRetry,
}: PreferencesSettingsCardProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Investment Preferences</CardTitle>
          </div>
          {!isLoading && !isError && (
            <Badge
              variant={autoReinvest ? "default" : "secondary"}
              className={cn(
                autoReinvest
                  ? "bg-primary/10 text-primary border-transparent"
                  : "bg-muted text-muted-foreground border-transparent"
              )}
            >
              {autoReinvest ? "Enabled" : "Disabled"}
            </Badge>
          )}
        </div>
        <CardDescription>
          Manage how your funds are handled when an investment cycle closes.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-between gap-4 py-2">
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full max-w-sm" />
            </div>
            <Skeleton className="h-6 w-11 rounded-full" />
          </div>
        ) : isError ? (
          <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Could not load your preferences.</span>
            </div>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/30 p-4">
            <div className="space-y-1">
              <Label
                htmlFor="auto-reinvest-switch"
                id="auto-reinvest-label"
                className="text-sm font-medium text-foreground cursor-pointer"
              >
                Auto-reinvest into next open cycle
              </Label>
              <p
                id="auto-reinvest-description"
                className="text-xs leading-relaxed text-muted-foreground"
              >
                When enabled, your available wallet balance will automatically be
                used to purchase whole shares whenever a new investment cycle opens.
                You can change this setting at any time.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              {isSaving && (
                <Loader2
                  className="h-4 w-4 animate-spin text-muted-foreground"
                  aria-hidden="true"
                />
              )}
              <button
                id="auto-reinvest-switch"
                type="button"
                role="switch"
                aria-checked={autoReinvest}
                aria-labelledby="auto-reinvest-label"
                aria-describedby="auto-reinvest-description"
                disabled={isSaving}
                onClick={() => onToggle(!autoReinvest)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
                  autoReinvest ? "bg-primary" : "bg-muted-foreground/30"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm transition-transform",
                    autoReinvest ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
