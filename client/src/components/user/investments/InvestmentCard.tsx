"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

export interface InvestmentCardProps {
  id: string;
  cycleId: string;
  cycleName: string;
  cycleStatus: string;
  shares: number;
  amountInvested: bigint;
  profitEarned: bigint;
  investedAt: Date;
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  OPEN_FOR_INVESTMENT: { label: "Open", variant: "default" },
  ACTIVE: { label: "Active", variant: "secondary" },
  CLOSING: { label: "Closing", variant: "outline" },
  COMPLETED: { label: "Completed", variant: "outline" },
  PENDING: { label: "Pending", variant: "outline" },
};

const InvestmentCard = ({
  cycleId,
  cycleName,
  cycleStatus,
  shares,
  amountInvested,
  profitEarned,
  investedAt,
}: InvestmentCardProps) => {
  const router = useRouter();
  const statusInfo = STATUS_BADGE[cycleStatus] ?? STATUS_BADGE.PENDING;

  return (
    <Card
      onClick={() => router.push(`/user/cycles/${cycleId}`)}
      className="cursor-pointer rounded-xl border-border bg-card transition-colors hover:bg-muted/30"
    >
      <CardContent className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-foreground">
              {cycleName}
            </h3>
            <p className="text-xs text-muted-foreground">
              Invested {format(investedAt, "MMM dd, yyyy")}
            </p>
          </div>
          <Badge variant={statusInfo.variant} className="shrink-0 rounded-md">
            {statusInfo.label}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Invested</p>
            <p className="font-mono text-sm font-semibold text-foreground">
              {formatCurrency(amountInvested)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Shares</p>
            <p className="font-mono text-sm font-semibold text-foreground">
              {shares.toLocaleString()}
            </p>
          </div>
        </div>

        {profitEarned > 0n && (
          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">
              Profit Earned
            </span>
            <span className="font-mono text-sm font-bold text-primary">
              +{formatCurrency(profitEarned)}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default InvestmentCard;
