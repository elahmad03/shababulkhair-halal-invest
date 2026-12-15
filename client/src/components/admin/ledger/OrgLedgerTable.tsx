"use client";

import { BookOpen, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type { OrgLedgerEntry } from "@/store/modules/ledger";

interface OrgLedgerTableProps {
  entries: OrgLedgerEntry[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  onCreateExpenseClick: () => void;
}

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getRecorderName(entry: OrgLedgerEntry): string {
  if (!entry.recordedBy) return "-";
  return `${entry.recordedBy.firstName} ${entry.recordedBy.lastName}`.trim() || "-";
}

export function OrgLedgerTable({
  entries,
  isLoading,
  page,
  totalPages,
  total,
  onPageChange,
  onCreateExpenseClick,
}: OrgLedgerTableProps) {
  if (isLoading) {
    return (
      <Card className="rounded-xl border-border bg-card">
        <CardContent className="space-y-3 p-4 md:p-6">
          {[0, 1, 2, 3, 4].map((idx) => (
            <Skeleton key={idx} className="h-12 w-full rounded-lg" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (entries.length === 0) {
    return (
      <Card className="rounded-xl border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <BookOpen className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-medium text-foreground">No ledger entries found</p>
            <p className="text-sm text-muted-foreground">
              Record an expense or adjust your filters to view organizational entries.
            </p>
          </div>
          <Button onClick={onCreateExpenseClick} className="mt-2 rounded-lg">
            <Plus className="mr-2 h-4 w-4" />
            Record Expense
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl border-border bg-card">
      <CardContent className="p-0">
        {/* Mobile stacked cards */}
        <div className="divide-y divide-border md:hidden">
          {entries.map((entry) => {
            const isIncome = entry.entryType === "INCOME";
            const amountKobo = BigInt(entry.amountKobo);
            const runningKobo = BigInt(entry.runningBalanceKobo);

            return (
              <div key={entry.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium text-foreground">{entry.source}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(entry.date)} • {entry.cycle?.cycleName ?? "General"}
                    </p>
                  </div>
                  <Badge
                    variant={isIncome ? "default" : "destructive"}
                    className="shrink-0 rounded-md"
                  >
                    {entry.entryType}
                  </Badge>
                </div>

                <div className="flex items-center justify-between pt-1 text-sm">
                  <span
                    className={`font-mono font-semibold ${
                      isIncome ? "text-primary" : "text-destructive"
                    }`}
                  >
                    {isIncome ? "+" : "-"}
                    {formatCurrency(amountKobo)}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    Bal: {formatCurrency(runningKobo)}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground">
                  Recorded by {getRecorderName(entry)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Desktop accessible scrollable table */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Organizational ledger entries"
          className="hidden max-h-[600px] overflow-auto md:block"
        >
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground">Date</TableHead>
                <TableHead className="text-muted-foreground">Source / Description</TableHead>
                <TableHead className="text-muted-foreground">Type</TableHead>
                <TableHead className="text-muted-foreground">Related Cycle</TableHead>
                <TableHead className="text-right text-muted-foreground">Amount</TableHead>
                <TableHead className="text-right text-muted-foreground">Running Balance</TableHead>
                <TableHead className="text-muted-foreground">Recorded By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => {
                const isIncome = entry.entryType === "INCOME";
                const amountKobo = BigInt(entry.amountKobo);
                const runningKobo = BigInt(entry.runningBalanceKobo);

                return (
                  <TableRow key={entry.id} className="border-border">
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {formatDate(entry.date)}
                    </TableCell>
                    <TableCell className="max-w-[280px] font-medium text-foreground">
                      <span className="line-clamp-2">{entry.source}</span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={isIncome ? "default" : "destructive"}
                        className="rounded-md"
                      >
                        {entry.entryType}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {entry.cycle?.cycleName ?? "General"}
                    </TableCell>
                    <TableCell
                      className={`whitespace-nowrap text-right font-mono font-semibold ${
                        isIncome ? "text-primary" : "text-destructive"
                      }`}
                    >
                      {isIncome ? "+" : "-"}
                      {formatCurrency(amountKobo)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-sm text-foreground">
                      {formatCurrency(runningKobo)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {getRecorderName(entry)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Showing page {page} of {Math.max(1, totalPages)} ({total} total{" "}
            {total === 1 ? "entry" : "entries"})
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="rounded-lg"
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="rounded-lg"
            >
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
