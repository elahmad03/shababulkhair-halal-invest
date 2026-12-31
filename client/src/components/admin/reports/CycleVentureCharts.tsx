"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const cycleCapitalConfig = {
  capitalRaisedNaira: {
    label: "Capital Raised",
    color: "var(--chart-1)",
  },
  ventureAllocatedNaira: {
    label: "Venture Allocated",
    color: "var(--chart-3)",
  },
  realizedProfitNaira: {
    label: "Realized Profit",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const profitSplitConfig = {
  investorPoolNaira: {
    label: "Investor Pool",
    color: "var(--chart-1)",
  },
  orgShareNaira: {
    label: "Organization Share",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const ventureStatusBadgeClass: Record<string, string> = {
  FUNDED: "border-border bg-secondary text-secondary-foreground",
  OPERATING: "border-border bg-accent text-accent-foreground",
  LIQUIDATED: "border-primary/30 bg-primary/10 text-primary",
};

interface CycleVentureChartsProps {
  cyclePerformance: PlatformAnalyticsData["cyclePerformance"];
  venturesReport: PlatformAnalyticsData["venturesReport"];
}

export function CycleVentureCharts({
  cyclePerformance,
  venturesReport,
}: CycleVentureChartsProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Cycle Capital vs Allocation vs Profit */}
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">
              Cycle Capital &amp; Profit Performance
            </CardTitle>
            <CardDescription>
              Capital raised compared against venture deployment and realized profit
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cyclePerformance.length === 0 ? (
              <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No investment cycles match the current filter.
              </div>
            ) : (
              <ChartContainer
                config={cycleCapitalConfig}
                className="h-[290px] w-full aspect-auto"
              >
                <BarChart
                  data={cyclePerformance}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="cycleName"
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
                              {cycleCapitalConfig[
                                name as keyof typeof cycleCapitalConfig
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
                    dataKey="capitalRaisedNaira"
                    fill="var(--color-capitalRaisedNaira)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="ventureAllocatedNaira"
                    fill="var(--color-ventureAllocatedNaira)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="realizedProfitNaira"
                    fill="var(--color-realizedProfitNaira)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Profit Distribution Split per Cycle */}
        <Card className="rounded-xl border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">
              Profit Distribution Split (Investors vs. Org)
            </CardTitle>
            <CardDescription>
              Distributed profit split across each investment cycle
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cyclePerformance.length === 0 ? (
              <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No profit distributions recorded yet.
              </div>
            ) : (
              <ChartContainer
                config={profitSplitConfig}
                className="h-[290px] w-full aspect-auto"
              >
                <BarChart
                  data={cyclePerformance}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="cycleName"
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
                              {profitSplitConfig[
                                name as keyof typeof profitSplitConfig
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
                    dataKey="investorPoolNaira"
                    stackId="profit"
                    fill="var(--color-investorPoolNaira)"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="orgShareNaira"
                    stackId="profit"
                    fill="var(--color-orgShareNaira)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Business Venture Performance Report */}
      <Card className="rounded-xl border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-foreground">
            Business Venture Allocation &amp; Realization
          </CardTitle>
          <CardDescription>
            Capital deployed, expected profit, and realized returns per venture
          </CardDescription>
        </CardHeader>
        <CardContent>
          {venturesReport.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              No business ventures found for the selected filter.
            </div>
          ) : (
            <>
              {/* Mobile stacked cards */}
              <div className="space-y-3 md:hidden">
                {venturesReport.map((v) => (
                  <div
                    key={v.id}
                    className="space-y-2.5 rounded-lg border border-border bg-background p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-foreground">
                          {v.companyName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {v.cycleName}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={ventureStatusBadgeClass[v.status] ?? ""}
                      >
                        {v.status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">Allocated</p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatCurrency(v.allocatedAmountKobo)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Realized (ROI)</p>
                        <p className="font-mono font-semibold tabular-nums text-primary">
                          {formatCurrency(v.profitRealizedKobo)} ({v.roiPercentage.toFixed(1)}%)
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop semantic table */}
              <div
                tabIndex={0}
                role="region"
                aria-label="Business venture performance table"
                className="hidden overflow-x-auto md:block"
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Venture</TableHead>
                      <TableHead scope="col">Cycle</TableHead>
                      <TableHead scope="col">Status</TableHead>
                      <TableHead scope="col" className="text-right">
                        Allocated
                      </TableHead>
                      <TableHead scope="col" className="text-right">
                        Expected Profit
                      </TableHead>
                      <TableHead scope="col" className="text-right">
                        Realized Profit
                      </TableHead>
                      <TableHead scope="col" className="text-right">
                        ROI
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {venturesReport.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-medium text-foreground">
                          {v.companyName}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {v.cycleName}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={ventureStatusBadgeClass[v.status] ?? ""}
                          >
                            {v.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatCurrency(v.allocatedAmountKobo)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                          {formatCurrency(v.expectedProfitKobo)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums text-primary">
                          {formatCurrency(v.profitRealizedKobo)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {v.roiPercentage.toFixed(2)}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
