"use client";

import {
  AlertCircle,
  Banknote,
  Building2,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { BankAccount } from "@/store/modules/user";

interface PreferencesSettingsCardProps {
  autoReinvest: boolean;
  autoWithdrawProfit: boolean;
  autoWithdrawBankAccountId: string | null;
  bankAccounts: BankAccount[];
  isKycVerified: boolean;
  isLoading: boolean;
  isError: boolean;
  isSaving: boolean;
  onToggleAutoReinvest: (nextValue: boolean) => void;
  onToggleAutoWithdrawProfit: (nextValue: boolean) => void;
  onSelectAutoWithdrawBank: (bankAccountId: string) => void;
  onOpenAddBank: () => void;
  onRetry: () => void;
}

export function PreferencesSettingsCard({
  autoReinvest,
  autoWithdrawProfit,
  autoWithdrawBankAccountId,
  bankAccounts,
  isKycVerified,
  isLoading,
  isError,
  isSaving,
  onToggleAutoReinvest,
  onToggleAutoWithdrawProfit,
  onSelectAutoWithdrawBank,
  onOpenAddBank,
  onRetry,
}: PreferencesSettingsCardProps) {
  const selectedBankId =
    autoWithdrawBankAccountId &&
    bankAccounts.some((b) => b.id === autoWithdrawBankAccountId)
      ? autoWithdrawBankAccountId
      : (bankAccounts.find((b) => b.isDefault)?.id ?? bankAccounts[0]?.id ?? "");

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Cycle & Payout Preferences</CardTitle>
          </div>
        </div>
        <CardDescription>
          Choose how your capital and cycle profits are handled automatically.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4 py-2">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-full max-w-sm" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
            <div className="flex items-center justify-between gap-4 py-2">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-full max-w-sm" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
          </div>
        ) : isError ? (
          <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Could not load your preferences.</span>
            </div>
            <Button variant="outline" size="sm" onClick={onRetry} className="rounded-lg">
              Retry
            </Button>
          </div>
        ) : (
          <>
            {/* Auto-Reinvest Capital */}
            <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/30 p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Label
                    htmlFor="auto-reinvest-switch"
                    id="auto-reinvest-label"
                    className="cursor-pointer text-sm font-medium text-foreground"
                  >
                    Auto-reinvest into next open cycle
                  </Label>
                  <Badge
                    variant={autoReinvest ? "default" : "secondary"}
                    className={cn(
                      autoReinvest
                        ? "border-transparent bg-primary/10 text-primary"
                        : "border-transparent bg-muted text-muted-foreground"
                    )}
                  >
                    {autoReinvest ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
                <p
                  id="auto-reinvest-description"
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  When enabled, your available wallet balance (including returned
                  capital) will automatically purchase whole shares when a new
                  cycle becomes active.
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
                  onClick={() => onToggleAutoReinvest(!autoReinvest)}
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

            {/* Auto-Withdraw Profit */}
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label
                      htmlFor="auto-withdraw-profit-switch"
                      id="auto-withdraw-profit-label"
                      className="cursor-pointer text-sm font-medium text-foreground"
                    >
                      Auto-withdraw cycle profit
                    </Label>
                    <Badge
                      variant={autoWithdrawProfit ? "default" : "secondary"}
                      className={cn(
                        autoWithdrawProfit
                          ? "border-transparent bg-primary/10 text-primary"
                          : "border-transparent bg-muted text-muted-foreground"
                      )}
                    >
                      {autoWithdrawProfit ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                  <p
                    id="auto-withdraw-profit-description"
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    Whenever a cycle closes and profit is distributed, your entire
                    earned profit is automatically submitted as a withdrawal
                    request for admin approval to your selected bank account.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    id="auto-withdraw-profit-switch"
                    type="button"
                    role="switch"
                    aria-checked={autoWithdrawProfit}
                    aria-labelledby="auto-withdraw-profit-label"
                    aria-describedby="auto-withdraw-profit-description"
                    disabled={isSaving}
                    onClick={() => onToggleAutoWithdrawProfit(!autoWithdrawProfit)}
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
                      autoWithdrawProfit ? "bg-primary" : "bg-muted-foreground/30"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm transition-transform",
                        autoWithdrawProfit ? "translate-x-5" : "translate-x-0"
                      )}
                    />
                  </button>
                </div>
              </div>

              {/* Destination bank account selector or prompt */}
              {bankAccounts.length > 0 ? (
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="auto-withdraw-bank-select"
                      className="flex items-center gap-1.5 text-xs font-medium text-foreground"
                    >
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      Payout bank account
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onOpenAddBank}
                      disabled={isSaving}
                      className="h-auto px-2 py-1 text-xs rounded-lg"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add new
                    </Button>
                  </div>

                  <Select
                    value={selectedBankId}
                    onValueChange={onSelectAutoWithdrawBank}
                    disabled={isSaving}
                  >
                    <SelectTrigger
                      id="auto-withdraw-bank-select"
                      className="rounded-lg bg-background"
                    >
                      <SelectValue placeholder="Select destination bank account" />
                    </SelectTrigger>
                    <SelectContent>
                      {bankAccounts.map((bank) => (
                        <SelectItem key={bank.id} value={bank.id}>
                          {bank.bankName} — {bank.accountNumber} ({bank.accountName})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Banknote className="h-4 w-4 shrink-0" />
                    <span>
                      No bank account on file. Set one before turning this on.
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onOpenAddBank}
                    disabled={isSaving}
                    className="rounded-lg self-start sm:self-auto"
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add Bank Account
                  </Button>
                </div>
              )}

              {!isKycVerified && (
                <div className="flex items-start gap-2 rounded-lg border border-border bg-background/60 p-3 text-xs text-muted-foreground">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>
                    Automatic profit withdrawals only execute while your KYC is
                    verified. Unverified accounts receive profit in their wallet
                    with a reminder notice.
                  </span>
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
