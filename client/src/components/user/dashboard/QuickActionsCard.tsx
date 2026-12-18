import Link from "next/link";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Layers, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface QuickActionsCardProps {
  pendingWithdrawalsCount: number;
}

export function QuickActionsCard({ pendingWithdrawalsCount }: QuickActionsCardProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle className="text-lg">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button asChild className="w-full justify-start rounded-lg">
          <Link href="/user/wallet?action=deposit">
            <ArrowDownToLine className="mr-2 h-5 w-5" />
            Fund Wallet
          </Link>
        </Button>

        <Button asChild variant="secondary" className="w-full justify-between rounded-lg">
          <Link href="/user/wallet?action=withdraw">
            <span className="flex items-center">
              <ArrowUpFromLine className="mr-2 h-5 w-5" />
              Request Withdrawal
            </span>
            {pendingWithdrawalsCount > 0 && (
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {pendingWithdrawalsCount} pending
              </span>
            )}
          </Link>
        </Button>

        <Button asChild variant="outline" className="w-full justify-start rounded-lg">
          <Link href="/user/cycles">
            <Layers className="mr-2 h-5 w-5" />
            Explore Cycles
          </Link>
        </Button>

        <Button asChild variant="outline" className="w-full justify-start rounded-lg">
          <Link href="/user/emergency">
            <AlertTriangle className="mr-2 h-5 w-5" />
            Emergency Request
          </Link>
        </Button>

        <Button asChild variant="ghost" className="w-full justify-start rounded-lg">
          <Link href="/user/profile">
            <Settings className="mr-2 h-5 w-5" />
            Profile & Auto-Reinvest
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
