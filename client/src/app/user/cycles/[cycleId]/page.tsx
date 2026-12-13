"use client";

import { use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import CycleSummaryCard from "@/components/user/cycles/cycleDetails/CycleSummaryCard";
import StickyInvestmentBar from "@/components/user/cycles/cycleDetails/StickyInvestmentbar";
import FloatingInvestmentFooter from "@/components/user/cycles/cycleDetails/FloatingInvestmentFooter";
import { useGetCycleByIdQuery, useGetMemberPositionQuery } from "@/store/hooks";
import { formatCurrency, formatDuration } from "@/lib/utils";
import { format } from "date-fns";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Target,
  TrendingUp,
  Briefcase,
  Shield,
  AlertCircle,
  Loader2,
  Users,
  Layers,
  Wallet,
} from "lucide-react";
import type { Cycle, MemberPosition } from "@/store/modules/cycle/cycle.types";

interface CycleDetailsPageProps {
  params: Promise<{
    cycleId: string;
  }>;
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  OPEN_FOR_INVESTMENT: { label: "Open for Investment", variant: "default" },
  ACTIVE: { label: "Active", variant: "secondary" },
  CLOSING: { label: "Closing Window", variant: "outline" },
  COMPLETED: { label: "Completed", variant: "outline" },
  PENDING: { label: "Pending", variant: "outline" },
};

const VENTURE_STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  FUNDED: { label: "Funded", variant: "secondary" },
  OPERATING: { label: "Operating", variant: "default" },
  LIQUIDATED: { label: "Liquidated", variant: "outline" },
};

const formatDateSafe = (
  dateStr?: string | null,
  formatPattern = "MMM dd, yyyy",
  fallback = "TBA"
) => {
  if (!dateStr) return fallback;
  try {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? fallback : format(d, formatPattern);
  } catch {
    return fallback;
  }
};

function CycleDetailsPageContent({
  cycle,
  position,
  isLoading,
  isError,
  error,
}: {
  cycle: Cycle | null;
  position: MemberPosition | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
}) {
  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="space-y-3 text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading cycle details...</p>
        </div>
      </div>
    );
  }

  if (isError || !cycle) {
    const errorMessage =
      error &&
      typeof error === "object" &&
      "data" in error &&
      typeof error.data === "object" &&
      error.data !== null &&
      "message" in error.data
        ? (error.data as { message: string }).message
        : "Failed to load cycle details. Please try again.";

    return (
      <div className=" p-4 md:p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const statusInfo = STATUS_BADGE[cycle.status ?? "PENDING"] ?? STATUS_BADGE.PENDING;
  const isOpenForInvestment = cycle.status === "OPEN_FOR_INVESTMENT";

  const totalInvestedKobo = BigInt(cycle.totalInvestedKobo ?? "0");
  const totalSharesAllocated = Number(cycle.totalSharesAllocated ?? 0);
  const membersInvested = Number(cycle._count?.investments ?? 0);

  const myInvestment = position?.investment ?? position?.invested ?? null;
  const myShares = Number(myInvestment?.sharesAllocated ?? 0);
  const myAmountKobo = BigInt(myInvestment?.amountInvestedKobo ?? "0");
  const myProfitKobo = BigInt(myInvestment?.profitEarnedKobo ?? "0");
  const hasPosition = myShares > 0 || myAmountKobo > 0n;

  const poolSharePercent =
    totalSharesAllocated > 0 && myShares > 0
      ? ((myShares / totalSharesAllocated) * 100).toFixed(2)
      : "0.00";

  const ventures = cycle.businessVentures ?? [];

  return (
    <>
      <StickyInvestmentBar cycle={cycle} />

      <main className="min-h-screen pb-24 lg:pb-8">
        <div className="mx-auto max-w-screen-lg space-y-6 p-4 md:p-6">
          {/* Back Navigation */}
          <div>
            <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-lg">
              <Link href="/user/cycles">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Investment Cycles
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column - Main Content */}
            <div className="space-y-6 lg:col-span-7">
              {/* Hero Card */}
              <Card className="rounded-xl border-border bg-card">
                <CardHeader className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={statusInfo.variant} className="rounded-md">
                      {statusInfo.label}
                    </Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      Created {formatDateSafe(cycle.createdAt, "MMM dd, yyyy", "-")}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="text-2xl font-bold tracking-tight sm:text-3xl">
                      {cycle.cycleName}
                    </CardTitle>
                    <p className="font-mono text-lg font-semibold text-primary sm:text-xl">
                      {formatCurrency(cycle.pricePerShareKobo)} per share
                    </p>
                  </div>
                  {cycle.description && (
                    <CardDescription className="text-sm leading-relaxed">
                      {cycle.description}
                    </CardDescription>
                  )}
                </CardHeader>
              </Card>

              {/* Live Pool & Participation Metrics */}
              <section
                aria-label="Cycle Pool Metrics"
                className="grid grid-cols-2 gap-4 sm:grid-cols-4"
              >
                <Card className="rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">Total Invested</p>
                      <Wallet className="h-4 w-4 text-primary shrink-0" />
                    </div>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground truncate">
                      {formatCurrency(totalInvestedKobo)}
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">Shares Sold</p>
                      <Layers className="h-4 w-4 text-primary shrink-0" />
                    </div>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground">
                      {totalSharesAllocated.toLocaleString()}
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">Members</p>
                      <Users className="h-4 w-4 text-primary shrink-0" />
                    </div>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground">
                      {membersInvested.toLocaleString()}
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">Ventures</p>
                      <Briefcase className="h-4 w-4 text-primary shrink-0" />
                    </div>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground">
                      {cycle._count?.businessVentures ?? ventures.length}
                    </p>
                  </CardContent>
                </Card>
              </section>

              {/* Member's Own Position */}
              <Card className="rounded-xl border-primary/30 bg-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg">Your Position</CardTitle>
                    {hasPosition && (
                      <Badge variant="secondary" className="rounded-md font-mono">
                        {poolSharePercent}% of pool
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {hasPosition ? (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Shares Held</p>
                        <p className="font-mono text-lg font-bold text-foreground">
                          {myShares.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Amount Invested</p>
                        <p className="font-mono text-lg font-bold text-foreground">
                          {formatCurrency(myAmountKobo)}
                        </p>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-xs text-muted-foreground">Profit Earned</p>
                        <p className="font-mono text-lg font-bold text-primary">
                          {myProfitKobo > 0n
                            ? `+${formatCurrency(myProfitKobo)}`
                            : cycle.profitDistributionStatus === "COMPLETED"
                            ? formatCurrency(0n)
                            : "Pending"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-muted-foreground">
                        {isOpenForInvestment
                          ? "You have not purchased shares in this cycle yet."
                          : "You do not hold shares in this investment cycle."}
                      </p>
                      {isOpenForInvestment && (
                        <Button asChild size="sm" className="rounded-lg shrink-0">
                          <Link href={`/user/invest/${cycle.id}`}>
                            <TrendingUp className="mr-2 h-4 w-4" />
                            Purchase Shares
                          </Link>
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Funding Window & Lifecycle Schedule */}
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle className="text-lg">Funding Window & Schedule</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-lg border border-border p-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <Calendar className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Funding Opens</p>
                        <p className="font-mono text-sm font-semibold text-foreground">
                          {formatDateSafe(cycle.fundingOpensAt, "MMM dd, yyyy", "Open Now")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-lg border border-border p-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <Calendar className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Funding Closes</p>
                        <p className="font-mono text-sm font-semibold text-foreground">
                          {formatDateSafe(cycle.fundingClosesAt, "MMM dd, yyyy", "Until Closed")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-lg border border-border p-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <Clock className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Cycle Duration</p>
                        <p className="font-mono text-sm font-semibold text-foreground">
                          {formatDuration(cycle.activeStartsAt, cycle.activeEndsAt, "TBA")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-lg border border-border p-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <Target className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Maturity Date</p>
                        <p className="font-mono text-sm font-semibold text-foreground">
                          {formatDateSafe(cycle.activeEndsAt, "MMM dd, yyyy", "TBA")}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Allocated Business Ventures */}
              <Card className="rounded-xl">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">Allocated Business Ventures</CardTitle>
                      <CardDescription>
                        Vetted Halal enterprises deployed with capital from this cycle.
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="rounded-md font-mono">
                      {ventures.length}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {ventures.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-8 px-4 text-center">
                      <Briefcase className="mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm font-medium text-foreground">
                        No ventures assigned yet
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Ventures are allocated by the investment committee once capital pooling is underway.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {ventures.map((venture) => {
                        const vBadge =
                          VENTURE_STATUS_BADGE[venture.status] ?? VENTURE_STATUS_BADGE.FUNDED;
                        const realizedKobo = BigInt(venture.profitRealizedKobo ?? "0");
                        return (
                          <div
                            key={venture.id}
                            className="rounded-lg border border-border bg-muted/20 p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <h3 className="font-semibold text-foreground truncate">
                                  {venture.companyName}
                                </h3>
                                {venture.businessDescription && (
                                  <p className="text-xs text-muted-foreground line-clamp-2">
                                    {venture.businessDescription}
                                  </p>
                                )}
                              </div>
                              <Badge variant={vBadge.variant} className="shrink-0 rounded-md">
                                {vBadge.label}
                              </Badge>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3 text-xs">
                              <div>
                                <p className="text-muted-foreground">Allocated Capital</p>
                                <p className="font-mono font-semibold text-foreground">
                                  {formatCurrency(venture.allocatedAmountKobo)}
                                </p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Expected Profit</p>
                                <p className="font-mono font-semibold text-foreground">
                                  {formatCurrency(venture.expectedProfitKobo)}
                                </p>
                              </div>
                              <div className="col-span-2 sm:col-span-1">
                                <p className="text-muted-foreground">Realized Profit</p>
                                <p className="font-mono font-semibold text-primary">
                                  {realizedKobo > 0n
                                    ? formatCurrency(realizedKobo)
                                    : "In Progress"}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Shariah Governance & Risk Disclosure */}
              <Card className="rounded-xl border-border bg-card">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">
                      Shariah Governance & Important Information
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground leading-relaxed">
                  <p>
                    • Capital pooled during the funding window is deployed into vetted Shariah-compliant commercial ventures under a Mudharabah profit-sharing structure.
                  </p>
                  <p>
                    • Shares remain locked for the duration of the active cycle until profit distribution and settlement are completed.
                  </p>
                  <p>
                    • Returns depend on realized venture performance; past performance does not guarantee future results.
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Desktop Sticky Summary */}
            <div className="hidden lg:block lg:col-span-5">
              <div className="sticky top-6">
                <CycleSummaryCard cycle={cycle} hasPosition={hasPosition} />
              </div>
            </div>
          </div>

          {/* Mobile Summary */}
          <div className="lg:hidden">
            <CycleSummaryCard cycle={cycle} hasPosition={hasPosition} />
          </div>
        </div>

        <FloatingInvestmentFooter cycle={cycle} />
      </main>
    </>
  );
}

export default function CycleDetailsPage({ params }: CycleDetailsPageProps) {
  const { cycleId } = use(params);

  if (!cycleId) notFound();

  const {
    data: response,
    isLoading: cycleLoading,
    isError,
    error,
  } = useGetCycleByIdQuery(cycleId);
  const { data: positionResponse } = useGetMemberPositionQuery(cycleId);

  const cycle = response?.data ?? null;
  const position = positionResponse?.data ?? null;

  return (
    <CycleDetailsPageContent
      cycle={cycle}
      position={position}
      isLoading={cycleLoading}
      isError={isError}
      error={error}
    />
  );
}
