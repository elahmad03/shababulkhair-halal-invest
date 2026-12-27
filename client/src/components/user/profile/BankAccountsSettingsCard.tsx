"use client";

import { Building2, Plus, Star, Trash2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BankAccount } from "@/store/modules/user";

interface BankAccountsSettingsCardProps {
  bankAccounts: BankAccount[];
  autoWithdrawBankAccountId: string | null;
  autoWithdrawProfit: boolean;
  isLoading: boolean;
  busyAccountId: string | null;
  onAddBank: () => void;
  onSetDefault: (id: string) => void;
  onDelete: (id: string) => void;
}

export function BankAccountsSettingsCard({
  bankAccounts,
  autoWithdrawBankAccountId,
  autoWithdrawProfit,
  isLoading,
  busyAccountId,
  onAddBank,
  onSetDefault,
  onDelete,
}: BankAccountsSettingsCardProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Saved Bank Accounts</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Manage bank accounts used for profit payouts and withdrawals.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAddBank}
            className="rounded-lg self-start sm:self-auto"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Bank Account
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : bankAccounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center">
            <Building2 className="h-8 w-8 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                No bank account saved yet
              </p>
              <p className="text-xs text-muted-foreground">
                Add a bank account to enable automatic profit withdrawals when a
                cycle closes.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={onAddBank}
              className="rounded-lg"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Set Up Bank Account
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {bankAccounts.map((bank) => {
              const isBusy = busyAccountId === bank.id;
              const isAutoWithdrawTarget =
                autoWithdrawProfit && autoWithdrawBankAccountId === bank.id;

              return (
                <div
                  key={bank.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {bank.bankName}
                      </p>
                      {bank.isDefault && (
                        <Badge
                          variant="secondary"
                          className="border-transparent bg-primary/10 text-primary"
                        >
                          Default
                        </Badge>
                      )}
                      {isAutoWithdrawTarget && (
                        <Badge variant="outline" className="text-xs">
                          Auto-Withdraw
                        </Badge>
                      )}
                    </div>
                    <p className="font-mono text-xs text-foreground">
                      {bank.accountNumber}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {bank.accountName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!bank.isDefault && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => onSetDefault(bank.id)}
                        className="rounded-lg"
                      >
                        {isBusy ? (
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : (
                          <Star className="mr-1.5 h-4 w-4" />
                        )}
                        Set Default
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${bank.bankName} account`}
                      disabled={isBusy}
                      onClick={() => onDelete(bank.id)}
                      className="rounded-lg text-muted-foreground hover:text-destructive"
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
