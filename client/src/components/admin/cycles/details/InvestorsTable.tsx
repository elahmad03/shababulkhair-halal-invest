// components/admin/investors-table.tsx
"use client";

import * as React from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Input } from "@/components/ui/input";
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
import { Investor } from "@/lib/types/cycle";
import { formatCurrency } from "@/lib/utils";

const roleBadgeConfig: Record<string, { label: string; className: string }> = {
  ADMIN: {
    label: "Admin",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  COMMITTEE: {
    label: "Committee",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
  MEMBER: {
    label: "Member",
    className: "border-border bg-muted text-muted-foreground",
  },
};

const columns: ColumnDef<Investor>[] = [
  {
    accessorKey: "memberName",
    header: "Member Name",
  },
  {
    accessorKey: "contact",
    header: "Contact",
    cell: ({ row }) => (
      <span className="font-mono text-xs text-muted-foreground">
        {row.original.contact || "—"}
      </span>
    ),
  },
  {
    accessorKey: "role",
    header: "Role",
    cell: ({ row }) => {
      const roleKey = (row.original.role || "MEMBER").toUpperCase();
      const cfg = roleBadgeConfig[roleKey] ?? roleBadgeConfig.MEMBER;
      return (
        <Badge variant="outline" className={cfg.className}>
          {cfg.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "shares",
    header: "Shares",
  },
  {
    accessorKey: "amountInvested",
    header: "Amount Invested",
    cell: ({ row }) => formatCurrency(row.original.amountInvested),
  },
  {
    accessorKey: "sharePercentage",
    header: "Share %",
    cell: ({ row }) => `${row.original.sharePercentage.toFixed(2)}%`,
  },
  {
    accessorKey: "profitEarned",
    header: "Profit Earned",
    cell: ({ row }) =>
      row.original.profitEarned != null
        ? formatCurrency(row.original.profitEarned)
        : "N/A",
  },
  {
    accessorKey: "amountWithProfit",
    header: "Amount with Profit",
    cell: ({ row }) =>
      row.original.amountWithProfit != null
        ? formatCurrency(row.original.amountWithProfit)
        : "N/A",
  },
];

interface InvestorsTableProps {
  data: Investor[];
}

export function InvestorsTable({ data }: InvestorsTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      columnFilters,
    },
  });

  return (
    <div className="space-y-4">
      <Input
        placeholder="Search by member name..."
        value={
          (table.getColumn("memberName")?.getFilterValue() as string) ?? ""
        }
        onChange={(event) =>
          table.getColumn("memberName")?.setFilterValue(event.target.value)
        }
        className="max-w-sm"
      />
      <div className="rounded-md border">
        <div className="overflow-x-auto w-full">
          <div className="min-w-full">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      No results.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end space-x-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          Next
        </Button>
      </div>
    </div>
  );
}