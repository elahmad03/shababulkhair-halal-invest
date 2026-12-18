import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { MemberDashboardData } from "@/store/modules/dashboard/Dashboard.types";
import { Layers, Lock, TrendingUp, Wallet } from "lucide-react";

interface MemberKpiGridProps {
  wallet: MemberDashboardData["wallet"];
  portfolio: MemberDashboardData["portfolio"];
}

export function MemberKpiGrid({ wallet, portfolio }: MemberKpiGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Spendable Balance
          </CardTitle>
          <Wallet className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-2xl font-semibold tracking-tight text-foreground">
            {formatCurrency(wallet.balanceKobo)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Available for shares or withdrawal
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Locked Capital
          </CardTitle>
          <Lock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-2xl font-semibold tracking-tight text-foreground">
            {formatCurrency(wallet.lockedBalanceKobo)}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
            <span>{formatCurrency(wallet.activeCycleLockedKobo)} in cycles</span>
            {BigInt(wallet.pendingWithdrawalKobo) > 0n && (
              <span>· {formatCurrency(wallet.pendingWithdrawalKobo)} pending</span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Active Invested
          </CardTitle>
          <Layers className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-2xl font-semibold tracking-tight text-foreground">
            {formatCurrency(portfolio.totalActiveInvestedKobo)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {portfolio.totalActiveShares} shares across {portfolio.activeCycleCount}{" "}
            {portfolio.activeCycleCount === 1 ? "cycle" : "cycles"}
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Cumulative Profit
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-2xl font-semibold tracking-tight text-primary">
            {formatCurrency(portfolio.totalProfitEarnedKobo)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Across {portfolio.totalCyclesParticipated}{" "}
            {portfolio.totalCyclesParticipated === 1 ? "cycle" : "cycles"} total
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
