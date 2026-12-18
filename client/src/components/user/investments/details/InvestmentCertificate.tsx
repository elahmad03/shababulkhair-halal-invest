import Image from "next/image";
import { format } from "date-fns";
import { TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils";

interface InvestmentCertificateProps {
  investmentId: string;
  investorName: string;
  cycleName: string;
  cycleStatus: string;
  shares: number;
  pricePerShare: bigint;
  amountInvested: bigint;
  profitEarned: bigint;
  investedAt: Date;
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

const InvestmentCertificate = ({
  investmentId,
  investorName,
  cycleName,
  cycleStatus,
  shares,
  pricePerShare,
  amountInvested,
  profitEarned,
  investedAt,
}: InvestmentCertificateProps) => {
  const normalizedStatus = cycleStatus.toUpperCase();
  const statusInfo = STATUS_BADGE[normalizedStatus] ?? STATUS_BADGE.PENDING;
  const showPerformance =
    (normalizedStatus === "COMPLETED" || profitEarned > 0n) && profitEarned > 0n;
  const totalReturn = amountInvested + profitEarned;
  const roiPercent =
    amountInvested > 0n
      ? ((Number(profitEarned) / Number(amountInvested)) * 100).toFixed(2)
      : "0.00";

  return (
    <Card className="rounded-xl border-2 border-primary/30 bg-card text-card-foreground">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-background p-1.5">
              <Image
                src="/logo.png"
                alt="Shababul Khair Logo"
                width={36}
                height={36}
                className="h-9 w-9 object-contain"
              />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Official Investment Certificate
              </p>
              <h2 className="text-xl font-bold sm:text-2xl">{cycleName}</h2>
            </div>
          </div>
          <Badge variant={statusInfo.variant} className="w-fit rounded-md">
            {statusInfo.label}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
          <span className="text-muted-foreground">
            Member: <strong className="text-foreground">{investorName}</strong>
          </span>
          <span className="font-mono text-muted-foreground">
            Ref: {investmentId.slice(0, 8).toUpperCase()}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <Separator />

        <div className="grid grid-cols-2 gap-4 sm:gap-6">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Principal Invested</p>
            <p className="font-mono text-xl font-bold text-primary sm:text-2xl">
              {formatCurrency(amountInvested)}
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Shares Held</p>
            <p className="font-mono text-xl font-bold text-foreground sm:text-2xl">
              {shares.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Price Per Share</p>
            <p className="font-mono text-base font-semibold text-foreground sm:text-lg">
              {formatCurrency(pricePerShare)}
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Investment Date</p>
            <p className="font-mono text-base font-semibold text-foreground sm:text-lg">
              {format(investedAt, "MMM dd, yyyy")}
            </p>
          </div>
        </div>

        {showPerformance && (
          <>
            <Separator />
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Profit & Settlement Summary
                </h3>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Net Profit Earned</span>
                  <span className="font-mono text-lg font-bold text-primary">
                    +{formatCurrency(profitEarned)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Total Return</span>
                  <span className="font-mono text-base font-bold text-foreground">
                    {formatCurrency(totalReturn)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="text-muted-foreground">Return on Investment</span>
                  <span className="font-mono font-bold text-primary">
                    {roiPercent}%
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default InvestmentCertificate;
