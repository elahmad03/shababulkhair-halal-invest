"use client";

import { useState } from "react";
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import HeaderBox from "@/components/common/HeaderBox";
import { CashflowCharts } from "@/components/admin/reports/CashflowCharts";
import { CycleVentureCharts } from "@/components/admin/reports/CycleVentureCharts";
import { LedgerAndOpsCharts } from "@/components/admin/reports/LedgerAndOpsCharts";
import { ReportKpiStrip } from "@/components/admin/reports/ReportKpiStrip";
import {
  exportPlatformAnalyticsCsv,
  exportPlatformAnalyticsPdf,
} from "@/components/admin/reports/reportExport";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useGetPlatformAnalyticsQuery,
  type AnalyticsRange,
} from "@/store/modules/dashboard";

export default function AdminReportsPage() {
  const [range, setRange] = useState<AnalyticsRange>("12m");
  const [cycleId, setCycleId] = useState<string>("ALL");
  const [exportingPdf, setExportingPdf] = useState(false);

  const { data: response, isLoading, isFetching, error, refetch } =
    useGetPlatformAnalyticsQuery({
      range,
      ...(cycleId !== "ALL" ? { cycleId } : {}),
    });

  const analytics = response?.data;
  const availableCycles = analytics?.filters.availableCycles ?? [];

  const handleExportCsv = () => {
    if (!analytics) return;
    exportPlatformAnalyticsCsv(analytics);
    toast.success("Platform CSV report downloaded");
  };

  const handleExportPdf = async () => {
    if (!analytics) return;
    setExportingPdf(true);
    try {
      await exportPlatformAnalyticsPdf(analytics);
      toast.success("Platform PDF report downloaded");
    } catch {
      toast.error("Failed to generate PDF report");
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-screen-xl flex-1 flex-col gap-6 p-4 pt-6 md:p-8">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <HeaderBox
          title="Analytics & Reports"
          subtext="Platform-wide financial performance, cycle liquidity, ledger trends, and operational compliance."
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="rounded-lg"
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!analytics}
            className="rounded-lg"
          >
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleExportPdf}
            disabled={!analytics || exportingPdf}
            className="rounded-lg"
          >
            {exportingPdf ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <FileText className="mr-1.5 h-4 w-4" />
            )}
            Download PDF Report
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="rounded-xl border-border bg-card">
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
            <div className="space-y-1.5">
              <Label
                htmlFor="analytics-range"
                className="text-xs text-muted-foreground"
              >
                Time Window
              </Label>
              <Select
                value={range}
                onValueChange={(v) => setRange(v as AnalyticsRange)}
              >
                <SelectTrigger
                  id="analytics-range"
                  className="w-full rounded-lg bg-background sm:w-48"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30d">Last 30 Days</SelectItem>
                  <SelectItem value="90d">Last 90 Days</SelectItem>
                  <SelectItem value="12m">Last 12 Months</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="analytics-cycle"
                className="text-xs text-muted-foreground"
              >
                Cycle Scope
              </Label>
              <Select value={cycleId} onValueChange={setCycleId}>
                <SelectTrigger
                  id="analytics-cycle"
                  className="w-full rounded-lg bg-background sm:w-64"
                >
                  <SelectValue placeholder="All Cycles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Investment Cycles</SelectItem>
                  {availableCycles.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.cycleName} ({c.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {analytics && (
            <p className="font-mono text-xs text-muted-foreground">
              Updated{" "}
              {new Intl.DateTimeFormat("en-NG", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(analytics.generatedAt))}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Error State */}
      {error && (
        <Card className="rounded-xl border-destructive/40 bg-destructive/10">
          <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Failed to load platform analytics. Please try again.</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="rounded-lg"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Executive KPI Strip */}
      <ReportKpiStrip summary={analytics?.summary} isLoading={isLoading} />

      {/* Chart Sections */}
      {isLoading || !analytics ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-[360px] w-full rounded-xl" />
          <Skeleton className="h-[360px] w-full rounded-xl" />
        </div>
      ) : (
        <Tabs defaultValue="cashflow" className="space-y-4">
          <TabsList className="flex h-auto w-full flex-nowrap justify-start overflow-x-auto rounded-lg border border-border bg-card p-1 sm:w-fit">
            <TabsTrigger value="cashflow" className="shrink-0">
              Cash Flow &amp; Liquidity
            </TabsTrigger>
            <TabsTrigger value="cycles" className="shrink-0">
              Cycles &amp; Ventures
            </TabsTrigger>
            <TabsTrigger value="ledger" className="shrink-0">
              Org Ledger
            </TabsTrigger>
            <TabsTrigger value="operations" className="shrink-0">
              KYC &amp; Operations
            </TabsTrigger>
          </TabsList>

          <TabsContent value="cashflow" className="space-y-6">
            <CashflowCharts
              cashflowSeries={analytics.cashflowSeries}
              summary={analytics.summary}
            />
          </TabsContent>

          <TabsContent value="cycles" className="space-y-6">
            <CycleVentureCharts
              cyclePerformance={analytics.cyclePerformance}
              venturesReport={analytics.venturesReport}
            />
          </TabsContent>

          <TabsContent value="ledger" className="space-y-6">
            <LedgerAndOpsCharts analytics={analytics} section="ledger" />
          </TabsContent>

          <TabsContent value="operations" className="space-y-6">
            <LedgerAndOpsCharts analytics={analytics} section="operations" />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
