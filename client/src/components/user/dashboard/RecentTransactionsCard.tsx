import Link from "next/link";
import { ArrowRight, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { MemberDashboardData } from "@/store/modules/dashboard/Dashboard.types";

interface RecentTransactionsCardProps {
  transactions: MemberDashboardData["recentTransactions"];
}

export function RecentTransactionsCard({ transactions }: RecentTransactionsCardProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg">Recent Activity</CardTitle>
        <Button asChild variant="ghost" size="sm" className="rounded-lg">
          <Link href="/user/wallet">
            Ledger <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <Receipt className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No transactions yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-medium text-foreground">
                    {tx.transactionType.replace(/_/g, " ")}
                  </p>
                  {tx.transactionRef && (
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {tx.transactionRef}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {new Date(tx.createdAt).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <div className="shrink-0 text-right space-y-1">
                  <p className="font-mono text-sm font-semibold text-foreground">
                    {formatCurrency(tx.amountKobo)}
                  </p>
                  <Badge
                    variant={
                      tx.transactionStatus === "FAILED" ? "destructive" : "secondary"
                    }
                    className="rounded-md text-xs"
                  >
                    {tx.transactionStatus}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
