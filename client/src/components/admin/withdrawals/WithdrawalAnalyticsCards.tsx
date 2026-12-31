"use client";

import {
  Ban,
  CheckCircle2,
  Clock,
  DollarSign,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type {
  WithdrawalAnalytics,
  WithdrawalStatusCounts,
} from "@/store/modules/wallet/walletApi";

interface WithdrawalAnalyticsCardsProps {
  analytics?: WithdrawalAnalytics;
  counts?: WithdrawalStatusCounts;
  isLoading: boolean;
}

export function WithdrawalAnalyticsCards({
  analytics,
  counts,
  isLoading,
}: WithdrawalAnalyticsCardsProps) {
  const pendingCount = counts?.PENDING ?? 0;
  const approvedCount = counts?.APPROVED ?? 0;
  const processedCount = (counts?.TRANSFERRED ?? 0) + (counts?.COMPLETED ?? 0);
  const rejectedCount = counts?.REJECTED ?? 0;
  const totalCount =
    pendingCount + approvedCount + processedCount + rejectedCount;

  const totalRequestedKobo = analytics?.totalRequestedKobo
    ? BigInt(analytics.totalRequestedKobo)
    : 0n;
  const pendingKobo = analytics?.pendingKobo
    ? BigInt(analytics.pendingKobo)
    : 0n;
  const approvedKobo = analytics?.approvedKobo
    ? BigInt(analytics.approvedKobo)
    : 0n;
  const processedKobo = analytics?.processedKobo
    ? BigInt(analytics.processedKobo)
    : 0n;
  const rejectedKobo = analytics?.rejectedKobo
    ? BigInt(analytics.rejectedKobo)
    : 0n;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <Card key={idx} className="rounded-xl border-border bg-card">
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-3.5 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "Total Requested",
      amount: totalRequestedKobo,
      subtitle: `${totalCount} ${totalCount === 1 ? "request" : "requests"}`,
      icon: Wallet,
      iconClass: "bg-muted text-foreground",
      valueClass: "text-foreground",
    },
    {
      title: "Pending Review",
      amount: pendingKobo,
      subtitle: `${pendingCount} ${pendingCount === 1 ? "request" : "requests"}`,
      icon: Clock,
      iconClass: "bg-secondary text-secondary-foreground",
      valueClass: "text-foreground",
    },
    {
      title: "Approved",
      amount: approvedKobo,
      subtitle: `${approvedCount} awaiting transfer`,
      icon: CheckCircle2,
      iconClass: "bg-accent text-accent-foreground",
      valueClass: "text-foreground",
    },
    {
      title: "Processed Amount",
      amount: processedKobo,
      subtitle: `${processedCount} transferred/completed`,
      icon: DollarSign,
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-primary",
    },
    {
      title: "Rejected",
      amount: rejectedKobo,
      subtitle: `${rejectedCount} ${rejectedCount === 1 ? "request" : "requests"}`,
      icon: Ban,
      iconClass: "bg-destructive/10 text-destructive",
      valueClass: "text-destructive",
    },
  ];

  return (
    <section aria-label="Withdrawal analytics summary">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((item) => {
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
                  {formatCurrency(item.amount)}
                </p>
                <p className="text-xs text-muted-foreground">{item.subtitle}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
