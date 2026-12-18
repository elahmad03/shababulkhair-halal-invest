"use client";

import { ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type { OrgLedgerSummary } from "@/store/modules/ledger";

interface LedgerStatsCardsProps {
  summary?: OrgLedgerSummary;
  isLoading: boolean;
}

export function LedgerStatsCards({ summary, isLoading }: LedgerStatsCardsProps) {
  const totalIncomeKobo = summary?.totalIncomeKobo ? BigInt(summary.totalIncomeKobo) : 0n;
  const totalExpenseKobo = summary?.totalExpenseKobo ? BigInt(summary.totalExpenseKobo) : 0n;
  const netKobo = summary?.netKobo ? BigInt(summary.netKobo) : 0n;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <Card key={idx} className="rounded-xl border-border bg-card">
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-7 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total Income
          </CardTitle>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ArrowDownLeft className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <p className="font-mono text-2xl font-semibold text-primary">
            {formatCurrency(totalIncomeKobo)}
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total Expenses
          </CardTitle>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <ArrowUpRight className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <p className="font-mono text-2xl font-semibold text-destructive">
            {formatCurrency(totalExpenseKobo)}
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Net Balance
          </CardTitle>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
            <Scale className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <p
            className={`font-mono text-2xl font-semibold ${
              netKobo >= 0n ? "text-foreground" : "text-destructive"
            }`}
          >
            {formatCurrency(netKobo)}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
