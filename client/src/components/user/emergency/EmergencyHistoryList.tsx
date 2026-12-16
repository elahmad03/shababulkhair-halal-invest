"use client";

import { AlertTriangle, Building2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { MemberEmergencyRequest, PaginationMeta } from "@/store/modules/emergency";
import { EmergencyStatusBadge } from "./EmergencyStatusBadge";

interface EmergencyHistoryListProps {
  requests: MemberEmergencyRequest[];
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function EmergencyHistoryList({
  requests,
  pagination,
  onPageChange,
}: EmergencyHistoryListProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle className="text-lg">Request History</CardTitle>
        <CardDescription>
          Track the approval and transfer progress of your emergency requests.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
            <AlertTriangle className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">No emergency requests yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Requests you submit will appear here along with review notes and payout updates.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="space-y-3 rounded-lg border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-base font-bold text-foreground">
                      {formatCurrency(req.amountKobo)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Requested {formatDate(req.requestedAt)}
                    </p>
                  </div>
                  <EmergencyStatusBadge status={req.status} />
                </div>

                <div className="rounded-md bg-muted/50 p-3 text-sm text-foreground">
                  {req.reason}
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Building2 className="h-4 w-4 shrink-0" />
                  <span>
                    {req.bankAccount.bankName} —{" "}
                    <span className="font-mono">{req.bankAccount.accountNumber}</span> (
                    {req.bankAccount.accountName})
                  </span>
                </div>

                {req.rejectionReason && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    <span className="font-semibold">Rejection reason:</span> {req.rejectionReason}
                  </div>
                )}

                {!req.rejectionReason && req.adminNote && (
                  <div className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">Admin note:</span>{" "}
                    {req.adminNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => onPageChange(pagination.page - 1)}
                disabled={pagination.page <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => onPageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
