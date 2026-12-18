import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Layers, TrendingUp, Wallet } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface PortfolioSummaryCardsProps {
  activeStaked: bigint;
  lifetimeProfit: bigint;
  totalShares: number;
}

const PortfolioSummaryCards = ({
  activeStaked,
  lifetimeProfit,
  totalShares,
}: PortfolioSummaryCardsProps) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Active Capital Staked
          </CardTitle>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <Wallet className="h-4 w-4 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold text-foreground sm:text-3xl">
            {formatCurrency(activeStaked)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Committed in open, active & closing cycles
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Lifetime Profit Earned
          </CardTitle>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold text-primary sm:text-3xl">
            {formatCurrency(lifetimeProfit)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Total realized returns across all cycles
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total Shares Held
          </CardTitle>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <Layers className="h-4 w-4 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-bold text-foreground sm:text-3xl">
            {totalShares.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Cumulative shares across your portfolio
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default PortfolioSummaryCards;
