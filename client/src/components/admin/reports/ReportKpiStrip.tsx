"use client";

import {
  Banknote,
  Landmark,
  Scale,
  TrendingUp,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type { PlatformAnalyticsData } from "@/store/modules/dashboard";

interface ReportKpiStripProps {
  summary?: PlatformAnalyticsData["summary"];
  isLoading: boolean;
}

export function ReportKpiStrip({ summary, isLoading }: ReportKpiStripProps) {
  if (isLoading || !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Card key={idx} className="rounded-xl border-border bg-card">
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <Skeleton className="h-7 w-36" />
              <Skeleton className="h-3.5 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const netLedgerKobo = BigInt(summary.netLedgerBalanceKobo || "0");

  const items = [
    {
      title: "Total Platform AUM",
      value: formatCurrency(summary.totalAumKobo),
      subtitle: `${formatCurrency(summary.spendableWalletKobo)} spendable`,
      icon: Landmark,
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
    },
    {
      title: "Capital Invested",
      value: formatCurrency(summary.totalCapitalInvestedKobo),
      subtitle: `${formatCurrency(summary.totalVentureAllocatedKobo)} deployed`,
      icon: Banknote,
      iconClass: "bg-secondary text-secondary-foreground",
      valueClass: "text-foreground",
    },
    {
      title: "Profit Distributed",
      value: formatCurrency(summary.totalProfitDistributedKobo),
      subtitle: `${formatCurrency(summary.totalInvestorProfitKobo)} to investors`,
      icon: TrendingUp,
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-primary",
    },
    {
      title: "Net Org Ledger",
      value: formatCurrency(netLedgerKobo),
      subtitle: `Income ${formatCurrency(summary.ledgerIncomeKobo)}`,
      icon: Scale,
      iconClass:
        netLedgerKobo >= 0n
          ? "bg-muted text-foreground"
          : "bg-destructive/10 text-destructive",
      valueClass:
        netLedgerKobo >= 0n ? "text-foreground" : "text-destructive",
    },
    {
      title: "Verified Members",
      value: `${summary.verifiedKycUsers} / ${summary.totalUsers}`,
      subtitle: `${summary.activeInvestors} active investors`,
      icon: Users,
      iconClass: "bg-accent text-accent-foreground",
      valueClass: "text-foreground",
    },
  ];

  return (
    <section aria-label="Platform executive KPIs">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="rounded-xl border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {item.title}
                </CardTitle>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.iconClass}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent className="space-y-1">
                <p
                  className={`font-mono text-xl font-semibold tabular-nums ${item.valueClass}`}
                >
                  {item.value}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.subtitle}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
