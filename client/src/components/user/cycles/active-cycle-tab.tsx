"use client";

import { useRouter } from "next/navigation";
import { CycleCard } from "./cycle-card";
import {
  useGetMemberInvestmentHistoryQuery,
  useListCyclesQuery,
} from "@/store/hooks";
import { formatCurrency } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Briefcase, Loader2 } from "lucide-react";

function formatShortDate(dateStr?: string | null, fallback = "TBA") {
  if (!dateStr) return fallback;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ActiveCyclesTab() {
  const router = useRouter();
  const {
    data: historyResponse,
    isLoading: historyLoading,
    isError: historyError,
    error: historyErrorData,
  } = useGetMemberInvestmentHistoryQuery();
  const { data: cyclesResponse, isLoading: cyclesLoading } = useListCyclesQuery(
    {
      page: 1,
      limit: 50,
    }
  );

  const allCycles =
    cyclesResponse?.data?.cycles ?? cyclesResponse?.data?.data ?? [];
  const activeOrClosingCycles = allCycles.filter(
    (c) => c.status === "ACTIVE" || c.status === "CLOSING"
  );
  const myInvestments = historyResponse?.data ?? [];

  const isLoading = historyLoading || cyclesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="space-y-3 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Loading active & closing cycles...
          </p>
        </div>
      </div>
    );
  }

  if (historyError) {
    const errorMessage =
      historyErrorData &&
      typeof historyErrorData === "object" &&
      "data" in historyErrorData &&
      typeof historyErrorData.data === "object" &&
      historyErrorData.data !== null &&
      "message" in historyErrorData.data
        ? (historyErrorData.data as { message: string }).message
        : "Failed to load active cycles. Please try again.";

    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{errorMessage}</AlertDescription>
      </Alert>
    );
  }

  if (activeOrClosingCycles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-12 px-4 text-center">
        <Briefcase className="mb-3 h-8 w-8 text-muted-foreground" />
        <p className="text-base font-medium text-foreground">
          No active or closing cycles right now
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check the Open tab to participate in upcoming funding windows.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Active and Closing Cycles"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6"
    >
      {activeOrClosingCycles.map((cycle) => {
        const myInv = myInvestments.find((inv) => inv.cycleId === cycle.id);
        const totalInvested = formatCurrency(cycle.totalInvestedKobo ?? "0");
        const sharesPurchased = Number(
          cycle.totalSharesAllocated ?? 0
        ).toLocaleString();
        const membersInvested = Number(
          cycle._count?.investments ?? 0
        ).toLocaleString();

        const details = [
          {
            label: "Your Position",
            value: myInv
              ? `${Number(myInv.sharesAllocated).toLocaleString()} shares (${formatCurrency(myInv.amountInvestedKobo)})`
              : "Not invested",
          },
          {
            label: "Funding Window",
            value: `${formatShortDate(cycle.fundingOpensAt, "-")} – ${formatShortDate(cycle.fundingClosesAt, "-")}`,
          },
          {
            label: "Maturity Date",
            value: formatShortDate(cycle.activeEndsAt, "TBA"),
          },
        ];

        return (
          <CycleCard
            key={cycle.id}
            title={cycle.cycleName}
            description={cycle.description}
            status={cycle.status}
            metrics={[
              { label: "Total Invested", value: totalInvested },
              { label: "Shares Sold", value: sharesPurchased },
              { label: "Members", value: membersInvested },
            ]}
            details={details}
            buttonText="View Cycle Details"
            buttonVariant="outline"
            onButtonClick={() => router.push(`/user/cycles/${cycle.id}`)}
          />
        );
      })}
    </section>
  );
}
