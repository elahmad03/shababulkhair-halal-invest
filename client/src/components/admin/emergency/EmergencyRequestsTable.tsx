"use client";

import { useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import type {
  AdminEmergencyRecord,
  PaginationMeta,
} from "@/store/modules/emergency";
import { EmergencyStatusBadge } from "@/components/user/emergency";
import { ReviewEmergencyDialog } from "./ReviewEmergencyDialog";

interface EmergencyRequestsTableProps {
  requests: AdminEmergencyRecord[];
  isLoading?: boolean;
  pagination?: PaginationMeta;
  onPageChange?: (page: number) => void;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function EmergencyRequestsTable({
  requests,
  isLoading,
  pagination,
  onPageChange,
}: EmergencyRequestsTableProps) {
  const [selectedRequest, setSelectedRequest] =
    useState<AdminEmergencyRecord | null>(null);

  if (isLoading) {
    return (
      <Card className="rounded-xl p-4">
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </Card>
    );
  }

  if (requests.length === 0) {
    return (
      <Card className="rounded-xl">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <AlertTriangle className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">
            No emergency requests in this status
          </p>
          <p className="text-xs text-muted-foreground">
            Requests matching the selected status filter will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Desktop Table */}
      <Card className="hidden rounded-xl md:block">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Bank Account</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((req) => (
                <TableRow key={req.id}>
                  <TableCell>
                    <div className="font-medium text-foreground">{req.userName}</div>
                    <div className="text-xs text-muted-foreground">{req.userEmail}</div>
                  </TableCell>
                  <TableCell className="font-mono font-semibold text-foreground">
                    {formatCurrency(req.amountKobo)}
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {req.reason}
                    </p>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-foreground">{req.bankName}</div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {req.accountNumber}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDate(req.requestedAt)}
                  </TableCell>
                  <TableCell>
                    <EmergencyStatusBadge status={req.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg"
                      onClick={() => setSelectedRequest(req)}
                    >
                      <Eye className="mr-1.5 h-4 w-4" />
                      Review
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {requests.map((req) => (
          <Card key={req.id} className="rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-foreground">{req.userName}</p>
                <p className="text-xs text-muted-foreground">{req.userEmail}</p>
              </div>
              <EmergencyStatusBadge status={req.status} />
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-mono font-bold text-foreground">
                {formatCurrency(req.amountKobo)}
              </span>
            </div>

            <p className="line-clamp-2 rounded-md bg-muted/50 p-2.5 text-xs text-foreground">
              {req.reason}
            </p>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {req.bankName} ({req.accountNumber})
              </span>
              <span>{formatDate(req.requestedAt)}</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full rounded-lg"
              onClick={() => setSelectedRequest(req)}
            >
              <Eye className="mr-2 h-4 w-4" />
              Review Request
            </Button>
          </Card>
        ))}
      </div>

      {pagination && pagination.totalPages > 1 && onPageChange && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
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

      {selectedRequest && (
        <ReviewEmergencyDialog
          request={selectedRequest}
          isOpen={Boolean(selectedRequest)}
          onClose={() => setSelectedRequest(null)}
        />
      )}
    </>
  );
}
