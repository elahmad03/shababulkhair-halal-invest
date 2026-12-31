"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency } from "@/lib/utils";
import type { PlatformAnalyticsData } from "@/store/modules/dashboard";

function formatCompactNaira(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `₦${(value / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `₦${(value / 1_000).toFixed(0)}k`;
  }
  return `₦${value}`;
}

function formatTooltipNaira(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

const cashflowConfig = {
  depositsNaira: {
    label: "Deposits",
    color: "var(--chart-1)",
  },
  investmentsNaira: {
    label: "Share Purchases",
    color: "var(--chart-3)",
  },
  profitsNaira: {
    label: "Profits Credited",
    color: "var(--chart-5)",
  },
  withdrawalsNaira: {
    label: "Payouts",
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

const liquidityConfig = {
  spendable: {
    label: "Spendable Balance",
    color: "var(--chart-1)",
  },
  locked: {
    label: "Locked in Cycles / Pending",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

interface CashflowChartsProps {
  cashflowSeries: PlatformAnalyticsData["cashflowSeries"];
  summary: PlatformAnalyticsData["summary"];
}

export function CashflowCharts({
  cashflowSeries,
  summary,
}: CashflowChartsProps) {
  const spendableNaira = Number(BigInt(summary.spendableWalletKobo || "0")) / 100;
  const lockedNaira = Number(BigInt(summary.lockedWalletKobo || "0")) / 100;

  const liquidityData = [
    {
      name: "spendable",
      label: "Spendable Balance",
      value: spendableNaira,
      fill: "var(--color-spendable)",
    },
    {
      name: "locked",
      label: "Locked in Cycles / Pending",
      value: lockedNaira,
      fill: "var(--color-locked)",
    },
  ].filter((item) => item.value > 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Grouped Cash Flow Bar Chart */}
      <Card className="rounded-xl border-border bg-card lg:col-span-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-foreground">
            Platform Cash Flow Overview
          </CardTitle>
          <CardDescription>
            Completed deposits, share purchases, profit distributions, and member payouts
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cashflowSeries.length === 0 ? (
            <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
              No completed transactions recorded in this date range.
            </div>
          ) : (
            <ChartContainer
              config={cashflowConfig}
              className="h-[300px] w-full aspect-auto"
            >
              <BarChart
                data={cashflowSeries}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={68}
                  tickFormatter={formatCompactNaira}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val, name) => (
                        <div className="flex flex-1 items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {cashflowConfig[name as keyof typeof cashflowConfig]
                              ?.label ?? name}
                          </span>
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {formatTooltipNaira(val)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="depositsNaira"
                  fill="var(--color-depositsNaira)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="investmentsNaira"
                  fill="var(--color-investmentsNaira)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="profitsNaira"
                  fill="var(--color-profitsNaira)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="withdrawalsNaira"
                  fill="var(--color-withdrawalsNaira)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Wallet Liquidity Breakdown Donut */}
      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-foreground">
            Wallet Liquidity Split
          </CardTitle>
          <CardDescription>
            Spendable member balances vs. locked cycle &amp; withdrawal funds
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {liquidityData.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
              No wallet balances held on platform yet.
            </div>
          ) : (
            <ChartContainer
              config={liquidityConfig}
              className="mx-auto h-[220px] w-full aspect-auto"
            >
              <PieChart>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      nameKey="name"
                      formatter={(val, name) => (
                        <div className="flex flex-1 items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {liquidityConfig[name as keyof typeof liquidityConfig]
                              ?.label ?? name}
                          </span>
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {formatTooltipNaira(val)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Pie
                  data={liquidityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={86}
                  strokeWidth={3}
                >
                  {liquidityData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
          )}

          <div className="space-y-2 rounded-lg border border-border bg-background p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Spendable Balance</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {formatCurrency(summary.spendableWalletKobo)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Locked Capital</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {formatCurrency(summary.lockedWalletKobo)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
              <span className="font-medium text-foreground">Total Platform AUM</span>
              <span className="font-mono font-semibold tabular-nums text-primary">
                {formatCurrency(summary.totalAumKobo)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
