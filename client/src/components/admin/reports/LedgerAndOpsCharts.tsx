"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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

const ledgerFlowConfig = {
  incomeNaira: {
    label: "Org Income",
    color: "var(--chart-1)",
  },
  expenseNaira: {
    label: "Org Expenses",
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

const ledgerBalanceConfig = {
  closingBalanceNaira: {
    label: "Running Balance",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

const funnelConfig = {
  count: {
    label: "Accounts",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const opsConfig = {
  amountNaira: {
    label: "Volume (NGN)",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

interface LedgerAndOpsChartsProps {
  analytics: PlatformAnalyticsData;
  section: "ledger" | "operations";
}

export function LedgerAndOpsCharts({
  analytics,
  section,
}: LedgerAndOpsChartsProps) {
  if (section === "ledger") {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">
              Organizational Income vs. Expenses
            </CardTitle>
            <CardDescription>
              Period ledger inflows and operating expenses ({formatCurrency(analytics.summary.ledgerIncomeKobo)} income /{" "}
              {formatCurrency(analytics.summary.ledgerExpenseKobo)} expense)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.ledgerSeries.length === 0 ? (
              <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No organizational ledger entries in this period.
              </div>
            ) : (
              <ChartContainer
                config={ledgerFlowConfig}
                className="h-[290px] w-full aspect-auto"
              >
                <BarChart
                  data={analytics.ledgerSeries}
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
                              {ledgerFlowConfig[
                                name as keyof typeof ledgerFlowConfig
                              ]?.label ?? name}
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
                    dataKey="incomeNaira"
                    fill="var(--color-incomeNaira)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expenseNaira"
                    fill="var(--color-expenseNaira)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">
              Org Ledger Running Balance Trend
            </CardTitle>
            <CardDescription>
              Latest ledger balance: {formatCurrency(analytics.summary.netLedgerBalanceKobo)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.ledgerSeries.length === 0 ? (
              <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No ledger balance history in this period.
              </div>
            ) : (
              <ChartContainer
                config={ledgerBalanceConfig}
                className="h-[290px] w-full aspect-auto"
              >
                <AreaChart
                  data={analytics.ledgerSeries}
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
                        formatter={(val) => (
                          <div className="flex flex-1 items-center justify-between gap-4">
                            <span className="text-muted-foreground">
                              Closing Balance
                            </span>
                            <span className="font-mono font-medium tabular-nums text-foreground">
                              {formatTooltipNaira(val)}
                            </span>
                          </div>
                        )}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="closingBalanceNaira"
                    stroke="var(--color-closingBalanceNaira)"
                    fill="var(--color-closingBalanceNaira)"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Member Onboarding & KYC Funnel */}
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">
              Member &amp; KYC Conversion Funnel
            </CardTitle>
            <CardDescription>
              Progression from account registration to verified investor status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={funnelConfig}
              className="h-[270px] w-full aspect-auto"
            >
              <BarChart
                data={analytics.memberFunnel}
                layout="vertical"
                margin={{ top: 5, right: 16, left: 10, bottom: 5 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="stage"
                  type="category"
                  width={118}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => (
                        <div className="flex flex-1 items-center justify-between gap-4">
                          <span className="text-muted-foreground">Members</span>
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {Number(val).toLocaleString()}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar
                  dataKey="count"
                  fill="var(--color-count)"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Withdrawal Pipeline Volume */}
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">
              Disbursement &amp; Emergency Payout Pipeline
            </CardTitle>
            <CardDescription>
              Standard and emergency withdrawal amounts by operational status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={opsConfig}
              className="h-[270px] w-full aspect-auto"
            >
              <BarChart
                data={analytics.operationsPipeline.withdrawals}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="status"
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
                      formatter={(val, _name, item) => {
                        const count = (item?.payload as { count?: number })?.count ?? 0;
                        return (
                          <div className="flex flex-1 items-center justify-between gap-4">
                            <span className="text-muted-foreground">
                              {count} {count === 1 ? "request" : "requests"}
                            </span>
                            <span className="font-mono font-medium tabular-nums text-foreground">
                              {formatTooltipNaira(val)}
                            </span>
                          </div>
                        );
                      }}
                    />
                  }
                />
                <Bar
                  dataKey="amountNaira"
                  fill="var(--color-amountNaira)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Breakdown Cards: Manual Deposits, Member Breakdown, Deceased Claims */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">
              Manual Bank Deposits
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {analytics.operationsPipeline.manualDeposits.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2"
              >
                <span className="text-muted-foreground">
                  {item.status} ({item.count})
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatCurrency(item.amountKobo)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">
              KYC &amp; Account Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-muted-foreground">Verified KYC</span>
              <span className="font-mono font-semibold tabular-nums text-primary">
                {analytics.memberBreakdown.kycStatus.VERIFIED}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-muted-foreground">Pending Review KYC</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {analytics.memberBreakdown.kycStatus.PENDING_REVIEW}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-muted-foreground">
                Active / Suspended / Deceased
              </span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {analytics.memberBreakdown.accountStatus.ACTIVE} /{" "}
                {analytics.memberBreakdown.accountStatus.SUSPENDED} /{" "}
                {analytics.memberBreakdown.accountStatus.DECEASED}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">
              Deceased Member Claims
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-muted-foreground">Pending Review</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {analytics.operationsPipeline.deceasedClaims.PENDING_REVIEW}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-muted-foreground">Approved for Payout</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {analytics.operationsPipeline.deceasedClaims.APPROVED_FOR_PAYOUT}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-muted-foreground">Completed</span>
              <span className="font-mono font-semibold tabular-nums text-primary">
                {analytics.operationsPipeline.deceasedClaims.COMPLETED}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
