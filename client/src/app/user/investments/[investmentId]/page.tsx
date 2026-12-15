"use client";

import { use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadReceiptButton from "@/components/user/investments/details/DownloadButtonReceipt";
import InvestmentCertificate from "@/components/user/investments/details/InvestmentCertificate";
import InvestmentTimeline, {
  type TimelineEvent,
} from "@/components/user/investments/details/Investmenttimeline";
import {
  useAppSelector,
  useGetCycleByIdQuery,
  useGetMemberInvestmentHistoryQuery,
} from "@/store/hooks";
import { selectCurrentUser } from "@/store/modules/auth/authSlice";

interface InvestmentDetailPageProps {
  params: Promise<{
    investmentId: string;
  }>;
}

export default function InvestmentDetailPage({
  params,
}: InvestmentDetailPageProps) {
  const { investmentId } = use(params);
  if (!investmentId) notFound();

  const authUser = useAppSelector(selectCurrentUser);
  const {
    data: historyResponse,
    isLoading: historyLoading,
    isError: historyError,
  } = useGetMemberInvestmentHistoryQuery();

  const investment =
    historyResponse?.data?.find(
      (inv) => inv.id === investmentId || inv.cycleId === investmentId
    ) ?? null;

  const { data: cycleResponse, isLoading: cycleLoading } =
    useGetCycleByIdQuery(investment?.cycleId ?? "", {
      skip: !investment?.cycleId,
    });

  if (historyLoading || (investment && cycleLoading)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="space-y-3 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Loading investment receipt...
          </p>
        </div>
      </div>
    );
  }

  if (historyError) {
    return (
      <div className="mx-auto max-w-screen-lg p-4 md:p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load investment details. Please try again.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!investment) {
    return (
      <div className="mx-auto max-w-screen-lg space-y-4 p-4 md:p-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-lg">
          <Link href="/user/investments">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to My Investments
          </Link>
        </Button>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Investment record not found in your portfolio.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const cycle = cycleResponse?.data ?? investment.cycle;
  const cycleName = cycle?.cycleName ?? "Investment Cycle";
  const cycleStatus = String(cycle?.status ?? "PENDING");
  const pricePerShareKobo = BigInt(
    cycle?.pricePerShareKobo ?? investment.cycle?.pricePerShareKobo ?? "1000000"
  );
  const amountInvestedKobo = BigInt(investment.amountInvestedKobo ?? "0");
  const profitEarnedKobo = BigInt(investment.profitEarnedKobo ?? "0");
  const shares = Number(investment.sharesAllocated ?? 0);
  const investedAt = new Date(investment.createdAt);

  const investorName = authUser
    ? `${authUser.firstName} ${authUser.lastName}`.trim()
    : "Cooperative Member";

  const isActiveOrBeyond =
    cycleStatus === "ACTIVE" ||
    cycleStatus === "CLOSING" ||
    cycleStatus === "COMPLETED";
  const isClosingOrCompleted =
    cycleStatus === "CLOSING" || cycleStatus === "COMPLETED";
  const isCompleted = cycleStatus === "COMPLETED";

  const timelineEvents: TimelineEvent[] = [
    {
      label: "Shares Purchased & Capital Locked",
      date: investedAt,
      completed: true,
      icon: "check",
    },
    {
      label: "Cycle Activated & Capital Deployed",
      date: cycle?.activeStartsAt ? new Date(cycle.activeStartsAt) : null,
      completed: isActiveOrBeyond,
      icon: "check",
    },
    {
      label: "Closing Window & Profit Distribution",
      date:
        isClosingOrCompleted && cycle?.activeEndsAt
          ? new Date(cycle.activeEndsAt)
          : null,
      completed: isClosingOrCompleted,
      icon: "money",
    },
    {
      label: "Cycle Completed & Settled to Wallet",
      date: isCompleted && cycle?.activeEndsAt ? new Date(cycle.activeEndsAt) : null,
      completed: isCompleted,
      icon: "check",
    },
  ];

  return (
    <div className="mx-auto max-w-screen-lg space-y-6 p-4 md:p-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit rounded-lg">
          <Link href="/user/investments">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to My Investments
          </Link>
        </Button>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="outline" className="w-full rounded-lg sm:w-auto">
            <Link href={`/user/cycles/${investment.cycleId}`}>
              View Cycle
              <ExternalLink className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <DownloadReceiptButton
            investment={investment}
            cycle={{
              cycleName,
              status: cycleStatus,
              fundingOpensAt: cycle?.fundingOpensAt ?? null,
              activeStartsAt: cycle?.activeStartsAt ?? null,
              activeEndsAt: cycle?.activeEndsAt ?? null,
            }}
            user={{
              fullName: investorName,
              email: authUser?.email,
            }}
            pricePerShare={pricePerShareKobo}
          />
        </div>
      </div>

      {/* Certificate + Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <InvestmentCertificate
            investmentId={investment.id}
            investorName={investorName}
            cycleName={cycleName}
            cycleStatus={cycleStatus}
            shares={shares}
            pricePerShare={pricePerShareKobo}
            amountInvested={amountInvestedKobo}
            profitEarned={profitEarnedKobo}
            investedAt={investedAt}
          />
        </div>

        <div className="lg:col-span-5">
          <Card className="rounded-xl border-border bg-card">
            <CardHeader>
              <CardTitle className="text-lg">Investment Lifecycle</CardTitle>
            </CardHeader>
            <CardContent>
              <InvestmentTimeline events={timelineEvents} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
