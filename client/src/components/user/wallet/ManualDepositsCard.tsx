"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  Landmark,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useListMyManualDepositsQuery,
  type ManualDepositRecord,
} from "@/store/modules/wallet/walletApi";
import { formatCurrency } from "@/lib/utils";
import { ReceiptPreviewDialog } from "./ReceiptPreviewDialog";

export default function ManualDepositsCard() {
  const { data, isLoading } = useListMyManualDepositsQuery({ page: 1, limit: 10 });
  const [previewTarget, setPreviewTarget] =
    useState<ManualDepositRecord | null>(null);

  const deposits = data?.data?.deposits ?? [];

  if (isLoading) {
    return <Skeleton className="h-44 w-full rounded-xl" />;
  }

  if (deposits.length === 0) {
    return null;
  }

  const getBadge = (status: ManualDepositRecord["status"]) => {
    switch (status) {
      case "APPROVED":
        return (
          <Badge className="border-transparent bg-primary/10 text-primary">
            <CheckCircle2 className="mr-1 h-3 w-3" />
            Approved
          </Badge>
        );
      case "REJECTED":
        return (
          <Badge className="border-transparent bg-destructive/10 text-destructive">
            <XCircle className="mr-1 h-3 w-3" />
            Rejected
          </Badge>
        );
      default:
        return (
          <Badge className="border-transparent bg-secondary text-secondary-foreground">
            <Clock className="mr-1 h-3 w-3" />
            Pending
          </Badge>
        );
    }
  };

  return (
    <>
      <Card className="rounded-xl border-border/60">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base flex items-center gap-2">
            <Landmark className="h-4 w-4 text-primary" />
            Bank Transfer Proofs
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0 divide-y divide-border">
          {deposits.map((dep) => (
            <div
              key={dep.id}
              className="p-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {formatCurrency(dep.amountKobo)}
                  </span>
                  {getBadge(dep.status)}
                  {dep.transactionRef && (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {dep.transactionRef}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {dep.bankName} ({dep.accountNumber}) •{" "}
                  {new Intl.DateTimeFormat("en-NG", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(dep.createdAt))}
                </p>
                {dep.status === "REJECTED" && dep.rejectionReason && (
                  <p className="text-xs text-destructive bg-destructive/10 rounded-lg px-2.5 py-1.5">
                    Reason: {dep.rejectionReason}
                  </p>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewTarget(dep)}
                className="rounded-lg self-start sm:self-center shrink-0"
              >
                <Eye className="h-4 w-4 mr-1.5" />
                Receipt
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <ReceiptPreviewDialog
        depositId={previewTarget?.id ?? null}
        fileName={previewTarget?.receiptOriginalName}
        open={Boolean(previewTarget)}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null);
        }}
      />
    </>
  );
}
