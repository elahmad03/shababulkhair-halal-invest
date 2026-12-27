"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar, TrendingUp, Clock, Target, Users } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";
import type { Cycle } from "@/store/modules/cycle/cycle.types";
import { useRouter } from "next/navigation";

interface CycleSummaryCardProps {
  cycle: Cycle;
  hasPosition?: boolean;
  className?: string;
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

const formatDateSafe = (dateStr?: string | null, formatPattern = "MMM dd, yyyy", fallback = "TBA") => {
  if (!dateStr) return fallback;
  try {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? fallback : format(d, formatPattern);
  } catch {
    return fallback;
  }
};

const CycleSummaryCard = ({ cycle, hasPosition = false, className }: CycleSummaryCardProps) => {
  const router = useRouter();
  const isOpenForInvestment = cycle.status === "OPEN_FOR_INVESTMENT";
  const statusInfo = STATUS_BADGE[cycle.status ?? "PENDING"] ?? STATUS_BADGE.PENDING;

  const totalInvested = formatCurrency(cycle.totalInvestedKobo ?? "0");
  const totalShares = Number(cycle.totalSharesAllocated ?? 0).toLocaleString();
  const membersInvested = Number(cycle._count?.investments ?? 0).toLocaleString();
  const isDistributed = cycle.profitDistributionStatus === "COMPLETED";
  const investorsPoolProfit = isDistributed
    ? formatCurrency(cycle.investorProfitPoolKobo ?? "0")
    : "Pending";

  return (
    <Card className={className ? `rounded-xl ${className}` : "rounded-xl"}>
      <CardHeader className="space-y-3">
        <Badge variant={statusInfo.variant} className="w-fit rounded-md">
          {statusInfo.label}
        </Badge>
        <CardTitle className="text-xl font-bold sm:text-2xl">
          Cycle Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Price Per Share */}
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <p className="text-xs text-muted-foreground mb-1">Price Per Share</p>
          <p className="font-mono text-3xl font-bold text-primary">
            {formatCurrency(cycle.pricePerShareKobo)}
          </p>
        </div>

        {/* Live Pool Metrics */}
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-card p-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] text-muted-foreground">Total Invested</p>
            <p className="truncate font-mono text-sm font-semibold text-foreground">
              {totalInvested}
            </p>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] text-muted-foreground">Shares Sold</p>
            <p className="truncate font-mono text-sm font-semibold text-foreground">
              {totalShares}
            </p>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] text-muted-foreground">Members</p>
            <p className="truncate font-mono text-sm font-semibold text-foreground">
              {membersInvested}
            </p>
          </div>
        </div>

        <Separator />

        {/* Key Dates */}
        <div className="space-y-3.5 text-sm">
          <div className="flex items-start gap-3">
            <Calendar className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1 flex justify-between gap-2">
              <span className="text-muted-foreground">Funding Opens</span>
              <span className="font-mono font-medium text-foreground text-right">
                {formatDateSafe(cycle.fundingOpensAt, "MMM dd, yyyy", "Open Now")}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1 flex justify-between gap-2">
              <span className="text-muted-foreground">Funding Closes</span>
              <span className="font-mono font-medium text-foreground text-right">
                {formatDateSafe(cycle.fundingClosesAt, "MMM dd, yyyy", "Until Closed")}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1 flex justify-between gap-2">
              <span className="text-muted-foreground">Active Period</span>
              <span className="font-mono font-medium text-foreground text-right">
                {cycle.activeStartsAt
                  ? `${formatDateSafe(cycle.activeStartsAt, "MMM dd")} – ${formatDateSafe(cycle.activeEndsAt, "MMM dd, yyyy")}`
                  : "Starts on activation"}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Target className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1 flex justify-between gap-2">
              <span className="text-muted-foreground">Profit Split</span>
              <span className="font-medium text-foreground text-right">
                Mudharabah
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Users className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1 flex justify-between gap-2">
              <span className="text-muted-foreground">Distribution</span>
              <span className="font-medium text-foreground text-right">
                {isDistributed ? "Completed" : "Pending"}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <TrendingUp className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1 flex justify-between gap-2">
              <span className="text-muted-foreground">
                Profit Realized (Investors Pool)
              </span>
              <span className="font-mono font-semibold text-primary text-right">
                {investorsPoolProfit}
              </span>
            </div>
          </div>
        </div>

        <Separator />

        {/* Investment Action */}
        {isOpenForInvestment ? (
          <div className="space-y-2.5">
            <Button
              onClick={() => router.push(`/user/invest/${cycle.id}`)}
              className="w-full h-11 rounded-lg text-base font-semibold"
            >
              <TrendingUp className="mr-2 h-4 w-4" />
              {hasPosition ? "Buy More Shares" : "Invest Now"}
            </Button>
            <p className="text-xs text-center text-muted-foreground">
              Secure your shares before the funding window closes.
            </p>
          </div>
        ) : (
          <div className="rounded-lg bg-muted/50 p-3.5 text-center">
            <p className="text-xs font-medium text-muted-foreground">
              {cycle.status === "COMPLETED"
                ? "This cycle has been completed and settled."
                : cycle.status === "CLOSING"
                ? "Cycle is in closing window for disbursement requests."
                : "This cycle is not currently open for new share purchases."}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CycleSummaryCard;
