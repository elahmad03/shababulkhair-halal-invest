import Link from "next/link";
import { ArrowRight, CalendarClock, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { MemberDashboardData } from "@/store/modules/dashboard/Dashboard.types";

interface OpenCycleSpotlightProps {
  openCycle: MemberDashboardData["openCycle"];
}

export function OpenCycleSpotlight({ openCycle }: OpenCycleSpotlightProps) {
  if (!openCycle) {
    return (
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-lg">Open Investment Cycle</CardTitle>
          <CardDescription>
            No cycle is currently open for new share purchases.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-6 text-center">
          <Layers className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            You will receive a notification when the next investment window opens.
          </p>
        </CardContent>
        <CardFooter>
          <Button asChild variant="outline" className="w-full rounded-lg sm:w-auto">
            <Link href="/user/cycles">
              Browse All Cycles <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const closesLabel = openCycle.fundingClosesAt
    ? new Date(openCycle.fundingClosesAt).toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Until closed";

  return (
    <Card className="rounded-xl border-primary/30 bg-card">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="default" className="rounded-md">
              Open for Investment
            </Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarClock className="h-4 w-4" />
              Closes {closesLabel}
            </span>
          </div>
          <CardTitle className="text-xl">{openCycle.cycleName}</CardTitle>
          {openCycle.description && (
            <CardDescription>{openCycle.description}</CardDescription>
          )}
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-muted-foreground">Price per Share</p>
          <p className="font-mono text-base font-semibold">
            {formatCurrency(openCycle.pricePerShareKobo)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Pool Raised</p>
          <p className="font-mono text-base font-semibold">
            {formatCurrency(openCycle.totalRaisedKobo)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-xs text-muted-foreground">Your Position</p>
          <p className="font-mono text-base font-semibold">
            {openCycle.userShares} shares ({formatCurrency(openCycle.userInvestedKobo)})
          </p>
        </div>
      </CardContent>

      <CardFooter className="flex flex-col gap-2 sm:flex-row">
        <Button asChild className="w-full rounded-lg sm:w-auto">
          <Link href={`/user/invest/${openCycle.id}`}>
            Purchase Shares <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" className="w-full rounded-lg sm:w-auto">
          <Link href={`/user/cycles/${openCycle.id}`}>Cycle Details</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
