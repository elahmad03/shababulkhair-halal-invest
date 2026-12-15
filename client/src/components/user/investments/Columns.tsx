"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ExternalLink } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import Link from "next/link";

export interface InvestmentTableRow {
  id: string;
  cycleId: string;
  cycleName: string;
  cycleStatus: string;
  investedAt: Date;
  shares: number;
  amountInvested: bigint;
  profitEarned: bigint;
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  OPEN_FOR_INVESTMENT: { label: "Open", variant: "default" },
  ACTIVE: { label: "Active", variant: "secondary" },
  CLOSING: { label: "Closing", variant: "outline" },
  COMPLETED: { label: "Completed", variant: "outline" },
  PENDING: { label: "Pending", variant: "outline" },
};

export const columns: ColumnDef<InvestmentTableRow>[] = [
  {
    accessorKey: "cycleName",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="p-0 hover:bg-transparent"
      >
        Cycle Name
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => (
      <div className="font-medium text-foreground">
        {row.getValue("cycleName")}
      </div>
    ),
  },
  {
    accessorKey: "investedAt",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="p-0 hover:bg-transparent"
      >
        Date Invested
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const date = row.getValue("investedAt") as Date;
      return (
        <div className="text-sm text-muted-foreground">
          {format(date, "MMM dd, yyyy")}
        </div>
      );
    },
  },
  {
    accessorKey: "cycleStatus",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("cycleStatus") as string;
      const info = STATUS_BADGE[status] ?? STATUS_BADGE.PENDING;
      return (
        <Badge variant={info.variant} className="rounded-md">
          {info.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "shares",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="p-0 hover:bg-transparent"
      >
        Shares
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => (
      <div className="font-mono font-medium">
        {Number(row.getValue("shares")).toLocaleString()}
      </div>
    ),
  },
  {
    accessorKey: "amountInvested",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="p-0 hover:bg-transparent"
      >
        Amount Invested
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const amount = row.getValue("amountInvested") as bigint;
      return (
        <div className="font-mono font-medium text-foreground">
          {formatCurrency(amount)}
        </div>
      );
    },
  },
  {
    accessorKey: "profitEarned",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="p-0 hover:bg-transparent"
      >
        Profit Earned
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const profit = row.getValue("profitEarned") as bigint;
      return profit > 0n ? (
        <div className="font-mono font-bold text-primary">
          +{formatCurrency(profit)}
        </div>
      ) : (
        <div className="text-muted-foreground">-</div>
      );
    },
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => (
      <Button asChild variant="ghost" size="sm" className="rounded-lg">
        <Link href={`/user/investments/${row.original.id}`} title="View Receipt & Certificate">
          <ExternalLink className="h-4 w-4" />
        </Link>
      </Button>
    ),
  },
];
