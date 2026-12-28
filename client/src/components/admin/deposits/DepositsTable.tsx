"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  Landmark,
  XCircle,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type { AdminManualDepositRecord } from "@/store/modules/wallet/walletApi";
import { ReviewDepositDialog } from "./ReviewDepositDialog";
import { ReceiptPreviewDialog } from "@/components/user/wallet/ReceiptPreviewDialog";

interface DepositsTableProps {
  deposits: AdminManualDepositRecord[];
  isLoading?: boolean;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
}

export function DepositsTable({
  deposits,
  isLoading,
  pagination,
  onPageChange,
}: DepositsTableProps) {
  const [selectedDeposit, setSelectedDeposit] =
    useState<AdminManualDepositRecord | null>(null);
  const [receiptTarget, setReceiptTarget] =
    useState<AdminManualDepositRecord | null>(null);

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat("en-NG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));

  const getStatusBadge = (status: AdminManualDepositRecord["status"]) => {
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

  if (isLoading) {
    return (
      <Card className="rounded-xl p-4 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </Card>
    );
  }

  if (deposits.length === 0) {
    return (
      <Card className="rounded-xl p-10 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Landmark className="h-6 w-6 text-muted-foreground" />
        </div>
        <p className="text-base font-medium text-foreground">
          No deposit requests found
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Bank transfer proofs submitted by members will appear here.
        </p>
      </Card>
    );
  }

  return (
    <>
      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {deposits.map((dep) => (
          <Card key={dep.id} className="rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {dep.userName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {dep.userEmail}
                </p>
              </div>
              {getStatusBadge(dep.status)}
            </div>

            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="text-muted-foreground">Amount</p>
                <p className="font-mono text-base font-bold text-foreground">
                  {formatCurrency(dep.amountKobo)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-muted-foreground">Submitted</p>
                <p className="text-foreground">{formatDate(dep.createdAt)}</p>
              </div>
            </div>

            {(dep.transactionRef || dep.senderName || dep.transferReference) && (
              <div className="space-y-0.5 text-xs text-muted-foreground">
                {dep.transactionRef && (
                  <p className="font-mono text-foreground">{dep.transactionRef}</p>
                )}
                {(dep.senderName || dep.transferReference) && (
                  <p>
                    {dep.senderName ? `Sender: ${dep.senderName}` : ""}
                    {dep.senderName && dep.transferReference ? " • " : ""}
                    {dep.transferReference ? `Bank Ref: ${dep.transferReference}` : ""}
                  </p>
                )}
              </div>
            )}

            {dep.status === "REJECTED" && dep.rejectionReason && (
              <p className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                Reason: {dep.rejectionReason}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReceiptTarget(dep)}
                className="flex-1 rounded-lg"
              >
                <Eye className="mr-1.5 h-4 w-4" />
                Receipt
              </Button>
              <Button
                type="button"
                size="sm"
                variant={dep.status === "PENDING" ? "default" : "secondary"}
                onClick={() => setSelectedDeposit(dep)}
                className="flex-1 rounded-lg"
              >
                {dep.status === "PENDING" ? "Review" : "Details"}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block rounded-xl overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Sender / Ref</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deposits.map((dep) => (
                <TableRow key={dep.id}>
                  <TableCell>
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">{dep.userName}</p>
                      <p className="text-xs text-muted-foreground">
                        {dep.userEmail}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground">
                    {dep.transactionRef || "—"}
                  </TableCell>
                  <TableCell className="font-mono font-semibold">
                    {formatCurrency(dep.amountKobo)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div className="space-y-0.5">
                      <p className="text-foreground">
                        {dep.senderName || "—"}
                      </p>
                      {dep.transferReference && (
                        <p className="font-mono">{dep.transferReference}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(dep.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {getStatusBadge(dep.status)}
                      {dep.status === "REJECTED" && dep.rejectionReason && (
                        <p className="max-w-[220px] truncate text-xs text-destructive">
                          {dep.rejectionReason}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setReceiptTarget(dep)}
                        className="rounded-lg"
                      >
                        <Eye className="mr-1.5 h-4 w-4" />
                        Receipt
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          dep.status === "PENDING" ? "default" : "secondary"
                        }
                        onClick={() => setSelectedDeposit(dep)}
                        className="rounded-lg"
                      >
                        {dep.status === "PENDING" ? "Review" : "Details"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pagination && pagination.totalPages > 1 && onPageChange && (
        <div className="mt-4 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
            total)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="rounded-lg"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="rounded-lg"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <ReviewDepositDialog
        deposit={selectedDeposit}
        open={Boolean(selectedDeposit)}
        onOpenChange={(open) => {
          if (!open) setSelectedDeposit(null);
        }}
      />

      <ReceiptPreviewDialog
        depositId={receiptTarget?.id ?? null}
        fileName={receiptTarget?.receiptOriginalName}
        open={Boolean(receiptTarget)}
        onOpenChange={(open) => {
          if (!open) setReceiptTarget(null);
        }}
      />
    </>
  );
}
