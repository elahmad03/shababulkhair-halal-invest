import Link from "next/link";
import { ArrowRight, Briefcase } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { MemberDashboardData } from "@/store/modules/dashboard/Dashboard.types";

interface ActiveInvestmentsListProps {
  investments: MemberDashboardData["activeInvestments"];
}

export function ActiveInvestmentsList({ investments }: ActiveInvestmentsListProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg">Active Cycle Positions</CardTitle>
        <Button asChild variant="ghost" size="sm" className="rounded-lg">
          <Link href="/user/investments">
            View All <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {investments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Briefcase className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              You have no active cycle investments yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {investments.map((inv) => (
              <Link
                key={inv.id}
                href={`/user/cycles/${inv.cycleId}`}
                className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-muted/50 px-2 rounded-lg"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-foreground">
                      {inv.cycleName}
                    </p>
                    <Badge variant="secondary" className="rounded-md text-xs">
                      {inv.cycleStatus.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {inv.sharesAllocated} shares @ {formatCurrency(inv.pricePerShareKobo)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-semibold text-foreground">
                    {formatCurrency(inv.amountInvestedKobo)}
                  </p>
                  <p className="font-mono text-xs text-primary">
                    +{formatCurrency(inv.profitEarnedKobo)} profit
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
