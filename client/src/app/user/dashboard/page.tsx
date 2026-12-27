"use client";

import Link from "next/link";
import { AlertCircle, Banknote, Bell, RefreshCw, Repeat } from "lucide-react";
import { KycPrompt } from "@/components/shared/KycPrompt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ActiveInvestmentsList } from "@/components/user/dashboard/ActiveInvestmentsList";
import { MemberDashboardSkeleton } from "@/components/user/dashboard/MemberDashboardSkeleton";
import { MemberKpiGrid } from "@/components/user/dashboard/MemberKpiGrid";
import { OpenCycleSpotlight } from "@/components/user/dashboard/OpenCycleSpotlight";
import { QuickActionsCard } from "@/components/user/dashboard/QuickActionsCard";
import { RecentTransactionsCard } from "@/components/user/dashboard/RecentTransactionsCard";
import { useGetMemberDashboardQuery } from "@/store/modules/dashboard";

export default function MemberDashboardPage() {
  const { data, isLoading, isError, refetch } = useGetMemberDashboardQuery();

  if (isLoading) {
    return <MemberDashboardSkeleton />;
  }

  if (isError || !data?.data) {
    return (
      <div className="p-4 md:p-6">
        <Card className="rounded-xl border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-center justify-center gap-4 py-10 text-center">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <div className="space-y-1">
              <p className="text-base font-medium text-foreground">
                Unable to load your dashboard
              </p>
              <p className="text-sm text-muted-foreground">
                Please check your connection and try again.
              </p>
            </div>
            <Button onClick={() => refetch()} variant="outline" className="rounded-lg">
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const dashboard = data.data;

  return (
    <div className=" space-y-6 p-4 md:p-6">
      <KycPrompt href="/user/onboarding/kyc" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Welcome, {dashboard.user.firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Your cooperative portfolio, wallet, and cycle overview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/user/profile?tab=settings">
            <Badge
              variant={dashboard.user.autoReinvest ? "default" : "secondary"}
              className="gap-1.5 rounded-lg px-3 py-1"
            >
              <Repeat className="h-4 w-4" />
              Auto-Reinvest: {dashboard.user.autoReinvest ? "ON" : "OFF"}
            </Badge>
          </Link>

          <Link href="/user/profile?tab=settings">
            <Badge
              variant={dashboard.user.autoWithdrawProfit ? "default" : "secondary"}
              className="gap-1.5 rounded-lg px-3 py-1"
            >
              <Banknote className="h-4 w-4" />
              Auto-Withdraw Profit: {dashboard.user.autoWithdrawProfit ? "ON" : "OFF"}
            </Badge>
          </Link>

          {dashboard.unreadNotificationsCount > 0 && (
            <Link href="/user/notifications">
              <Badge variant="outline" className="gap-1.5 rounded-lg px-3 py-1">
                <Bell className="h-4 w-4" />
                {dashboard.unreadNotificationsCount} unread
              </Badge>
            </Link>
          )}
        </div>
      </div>

      <MemberKpiGrid wallet={dashboard.wallet} portfolio={dashboard.portfolio} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <OpenCycleSpotlight openCycle={dashboard.openCycle} />
          <ActiveInvestmentsList investments={dashboard.activeInvestments} />
        </div>

        <div className="space-y-6">
          <QuickActionsCard
            pendingWithdrawalsCount={dashboard.pendingWithdrawalsCount}
          />
          <RecentTransactionsCard transactions={dashboard.recentTransactions} />
        </div>
      </div>
    </div>
  );
}
