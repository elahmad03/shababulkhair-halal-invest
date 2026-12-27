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
import DownloadReceiptButton from "@/components/user/investments/details/DownloadButtonReceipt";
import { useAppSelector, useGetCycleByIdQuery, useGetMemberPositionQuery } from "@/store/hooks";
import { selectCurrentUser } from "@/store/modules/auth/authSlice";
import { formatCurrency, formatDuration } from "@/lib/utils";
import { format } from "date-fns";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Target,
  TrendingUp,
  Shield,
  AlertCircle,
  Loader2,
  Users,
  Layers,
  Wallet,
  Briefcase,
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
  investorName,
  investorEmail,
  isLoading,
  isError,
  error,
}: {
  cycle: Cycle | null;
  position: MemberPosition | null;
  investorName: string;
  investorEmail?: string;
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

  return (
    <>
      <StickyInvestmentBar cycle={cycle} />

      <main className="min-h-screen pb-24 lg:pb-8">
        <div className="space-y-6 p-4 md:p-6">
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
                      <p className="text-xs text-muted-foreground">Share Price</p>
                      <TrendingUp className="h-4 w-4 text-primary shrink-0" />
                    </div>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground truncate">
                      {formatCurrency(cycle.pricePerShareKobo)}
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
                  {hasPosition && myInvestment ? (
                    <div className="space-y-4">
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
                      <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row">
                        <DownloadReceiptButton
                          investment={myInvestment}
                          cycle={cycle}
                          user={{ fullName: investorName, email: investorEmail }}
                          pricePerShare={BigInt(cycle.pricePerShareKobo ?? "1000000")}
                          variant="outline"
                          className="w-full rounded-lg sm:w-auto"
                        />
                        <Button asChild variant="ghost" className="w-full rounded-lg sm:w-auto">
                          <Link href={`/user/investments/${myInvestment.id}`}>
                            View Certificate
                          </Link>
                        </Button>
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

              {/* Business Items Sold in This Cycle (No company names or allocation amounts) */}
              <Card className="rounded-xl border-border bg-card">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-primary" />
                    <div>
                      <CardTitle className="text-lg">Business Activities</CardTitle>
                      <CardDescription>
                        Products and commercial items traded in this investment cycle
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {cycle.businessVentures && cycle.businessVentures.length > 0 ? (
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {cycle.businessVentures.map((venture, index) => (
                        <li
                          key={venture.id}
                          className="flex items-start gap-3 px-4 py-3 text-sm"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 font-mono text-xs font-semibold text-primary">
                            {index + 1}
                          </span>
                          <span className="text-foreground leading-relaxed">
                            {venture.businessDescription?.trim() ||
                              "Vetted Shariah-compliant trading item"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      No business items listed for this cycle yet.
                    </p>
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

  const authUser = useAppSelector(selectCurrentUser);
  const {
    data: response,
    isLoading: cycleLoading,
    isError,
    error,
  } = useGetCycleByIdQuery(cycleId);
  const { data: positionResponse } = useGetMemberPositionQuery(cycleId);

  const cycle = response?.data ?? null;
  const position = positionResponse?.data ?? null;
  const investorName = authUser
    ? `${authUser.firstName} ${authUser.lastName}`.trim()
    : "Cooperative Member";

  return (
    <CycleDetailsPageContent
      cycle={cycle}
      position={position}
      investorName={investorName}
      investorEmail={authUser?.email}
      isLoading={cycleLoading}
      isError={isError}
      error={error}
    />
  );
}
