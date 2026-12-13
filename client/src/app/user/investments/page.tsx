"use client";

import Link from "next/link";
import PortfolioSummaryCards from "@/components/user/investments/PortfolioSummaryCard";
import InvestmentCard from "@/components/user/investments/InvestmentCard";
import { InvestmentsTable } from "@/components/user/investments/InvestmentsTable";
import {
  columns,
  type InvestmentTableRow,
} from "@/components/user/investments/Columns";
import { useGetMemberInvestmentHistoryQuery } from "@/store/hooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, ArrowRight, Briefcase, Loader2 } from "lucide-react";

export default function MyInvestmentsPage() {
  const {
    data: response,
    isLoading,
    isError,
    error,
  } = useGetMemberInvestmentHistoryQuery();

  const rawInvestments = response?.data ?? [];

  const investmentsWithCycles: InvestmentTableRow[] = rawInvestments.map(
    (inv) => ({
      id: inv.id,
      cycleId: inv.cycleId,
      cycleName: inv.cycle?.cycleName ?? "Investment Cycle",
      cycleStatus: inv.cycle?.status ?? "PENDING",
      shares: Number(inv.sharesAllocated ?? 0),
      amountInvested: BigInt(inv.amountInvestedKobo ?? "0"),
      profitEarned: BigInt(inv.profitEarnedKobo ?? "0"),
      investedAt: new Date(inv.createdAt),
    })
  );

  const activeStaked = investmentsWithCycles
    .filter(
      (inv) =>
        inv.cycleStatus === "OPEN_FOR_INVESTMENT" ||
        inv.cycleStatus === "ACTIVE" ||
        inv.cycleStatus === "CLOSING"
    )
    .reduce((sum, inv) => sum + inv.amountInvested, 0n);

  const lifetimeProfit = investmentsWithCycles.reduce(
    (sum, inv) => sum + inv.profitEarned,
    0n
  );

  const totalShares = investmentsWithCycles.reduce(
    (sum, inv) => sum + inv.shares,
    0
  );

  const sortedInvestments = [...investmentsWithCycles].sort(
    (a, b) => b.investedAt.getTime() - a.investedAt.getTime()
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            My Investments
          </h1>
          <p className="text-sm text-muted-foreground">
            Track your shareholdings, active capital, and realized Mudharabah profits.
          </p>
        </div>
        <Button asChild className="w-full rounded-lg sm:w-auto">
          <Link href="/user/cycles">
            Explore Cycles <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="space-y-3 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Loading your investment portfolio...
            </p>
          </div>
        </div>
      ) : isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error &&
            typeof error === "object" &&
            "data" in error &&
            typeof error.data === "object" &&
            error.data !== null &&
            "message" in error.data
              ? (error.data as { message: string }).message
              : "Failed to load your investments. Please try again."}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <PortfolioSummaryCards
            activeStaked={activeStaked}
            lifetimeProfit={lifetimeProfit}
            totalShares={totalShares}
          />

          {sortedInvestments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-12 px-4 text-center">
              <Briefcase className="mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-base font-medium text-foreground">
                No investments yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Browse open investment cycles to purchase your first shares.
              </p>
              <Button asChild variant="outline" className="mt-4 rounded-lg">
                <Link href="/user/cycles">View Open Cycles</Link>
              </Button>
            </div>
          ) : (
            <>
              {/* Mobile: Card View */}
              <div className="space-y-4 lg:hidden">
                {sortedInvestments.map((investment) => (
                  <InvestmentCard key={investment.id} {...investment} />
                ))}
              </div>

              {/* Desktop: Table View */}
              <div className="hidden lg:block">
                <InvestmentsTable columns={columns} data={sortedInvestments} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
