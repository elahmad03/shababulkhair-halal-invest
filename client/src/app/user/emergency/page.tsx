"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EmergencyHistoryList,
  EmergencyRequestForm,
} from "@/components/user/emergency";
import { useListMyEmergencyRequestsQuery } from "@/store/modules/emergency";

export default function UserEmergencyPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useListMyEmergencyRequestsQuery({
    page,
    limit: 10,
  });

  const payload = data?.data;

  return (
    <div className="mx-auto max-w-screen-lg space-y-6 p-4 md:p-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-lg">
          <Link href="/user/wallet">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Wallet
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Emergency Disbursements
        </h1>
        <p className="text-sm text-muted-foreground">
          Request urgent liquidity from your wallet or active cycle holdings and monitor admin review status.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-[460px] rounded-xl" />
          <Skeleton className="h-[460px] rounded-xl" />
        </div>
      ) : isError || !payload ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load your emergency disbursement data.</span>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <EmergencyRequestForm summary={payload.summary} />
          <EmergencyHistoryList
            requests={payload.data}
            pagination={payload.pagination}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
