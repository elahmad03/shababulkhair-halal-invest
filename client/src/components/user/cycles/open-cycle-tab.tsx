"use client";

import { useRouter } from "next/navigation";
import { CycleCard } from "./cycle-card";
import { useListCyclesQuery } from "@/store/hooks";
import { formatCurrency, formatDuration } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Layers, Loader2 } from "lucide-react";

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

export function OpenCyclesTab() {
  const router = useRouter();
  const {
    data: response,
    isLoading,
    isError,
    error,
  } = useListCyclesQuery({ page: 1, limit: 50 });

  const rawList = response?.data?.cycles ?? response?.data?.data ?? [];
  const openCycles = Array.isArray(rawList)
    ? rawList.filter((cycle) => cycle.status === "OPEN_FOR_INVESTMENT")
    : [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="space-y-3 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Loading open investment cycles...
          </p>
        </div>
      </div>
    );
  }

  if (isError) {
    const errorMessage =
      error &&
      "data" in error &&
      typeof error.data === "object" &&
      error.data !== null &&
      "message" in error.data
        ? (error.data as { message: string }).message
        : "Failed to load cycles. Please try again.";

    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{errorMessage}</AlertDescription>
      </Alert>
    );
  }

  if (openCycles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-12 px-4 text-center">
        <Layers className="mb-3 h-8 w-8 text-muted-foreground" />
        <p className="text-base font-medium text-foreground">
          No open investment cycles right now
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          You will be notified as soon as the next funding window opens.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Open Investment Cycles"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6"
    >
      {openCycles.map((cycle) => {
        const totalInvested = formatCurrency(cycle.totalInvestedKobo ?? "0");
        const sharesPurchased = Number(
          cycle.totalSharesAllocated ?? 0
        ).toLocaleString();
        const membersInvested = Number(
          cycle._count?.investments ?? 0
        ).toLocaleString();

        return (
          <CycleCard
            key={cycle.id}
            title={cycle.cycleName}
            description={cycle.description}
            status="OPEN_FOR_INVESTMENT"
            metrics={[
              { label: "Total Invested", value: totalInvested },
              { label: "Shares Sold", value: sharesPurchased },
              { label: "Members", value: membersInvested },
            ]}
            details={[
              {
                label: "Funding Opens",
                value: formatShortDate(cycle.fundingOpensAt, "Open Now"),
              },
              {
                label: "Funding Closes",
                value: formatShortDate(cycle.fundingClosesAt, "Until Closed"),
              },
              {
                label: "Price per Share",
                value: formatCurrency(cycle.pricePerShareKobo),
              },
              {
                label: "Cycle Duration",
                value: formatDuration(
                  cycle.activeStartsAt,
                  cycle.activeEndsAt,
                  "TBA"
                ),
              },
            ]}
            secondaryButtonText="View Details"
            onSecondaryClick={() => router.push(`/user/cycles/${cycle.id}`)}
            buttonText="Invest Now"
            buttonVariant="default"
            onButtonClick={() => router.push(`/user/invest/${cycle.id}`)}
          />
        );
      })}
    </section>
  );
}
