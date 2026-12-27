// components/admin/investors-table.tsx
"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Investor } from "@/lib/types/cycle";
import { formatCurrency } from "@/lib/utils";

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
    accessorKey: "shares",
    header: "Shares",
    cell: ({ row }) => (
      <span className="font-mono tabular-nums">
        {row.original.shares.toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: "amountInvested",
    header: "Amount Invested",
    cell: ({ row }) => (
      <span className="font-mono tabular-nums">
        {formatCurrency(row.original.amountInvested)}
      </span>
    ),
  },
  {
    accessorKey: "sharePercentage",
    header: "Share %",
    cell: ({ row }) => (
      <span className="font-mono tabular-nums">
        {row.original.sharePercentage.toFixed(2)}%
      </span>
    ),
  },
  {
    accessorKey: "profitEarned",
    header: "Profit Earned",
    cell: ({ row }) => (
      <span className="font-mono tabular-nums">
        {row.original.profitEarned != null
          ? formatCurrency(row.original.profitEarned)
          : "N/A"}
      </span>
    ),
  },
  {
    accessorKey: "amountWithProfit",
    header: "Amount with Profit",
    cell: ({ row }) => (
      <span className="font-mono tabular-nums">
        {row.original.amountWithProfit != null
          ? formatCurrency(row.original.amountWithProfit)
          : "N/A"}
      </span>
    ),
  },
  {
    accessorKey: "withdraw",
    header: "Withdraw",
    cell: ({ row }) => (
      <span className="font-mono tabular-nums text-muted-foreground">
        {row.original.withdraw > 0n
          ? formatCurrency(row.original.withdraw)
          : "—"}
      </span>
    ),
  },
  {
    accessorKey: "newCapital",
    header: "New Capital",
    cell: ({ row }) => (
      <span className="font-mono font-medium tabular-nums text-foreground">
        {formatCurrency(row.original.newCapital)}
      </span>
    ),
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
  const [globalFilter, setGlobalFilter] = React.useState("");

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue ?? "").trim().toLowerCase();
      if (!q) return true;
      return (
        row.original.memberName.toLowerCase().includes(q) ||
        (row.original.contact ?? "").toLowerCase().includes(q)
      );
    },
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      columnFilters,
      globalFilter,
    },
  });

  const hasActiveFilters = globalFilter.trim() !== "";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by member name or contact..."
            value={globalFilter}
            onChange={(event) => setGlobalFilter(event.target.value)}
            className="rounded-lg pl-9 pr-8"
            aria-label="Search cycle investors"
          />
          {globalFilter && (
            <button
              type="button"
              aria-label="Clear investor search"
              onClick={() => setGlobalFilter("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setGlobalFilter("")}
            className="w-fit rounded-lg text-muted-foreground hover:text-foreground"
          >
            <X className="mr-1 h-4 w-4" />
            Clear
          </Button>
        )}
      </div>

      <div className="rounded-md border">
        <div
          tabIndex={0}
          role="region"
          aria-label="Cycle investors table"
          className="w-full overflow-x-auto"
        >
          <div className="min-w-full">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id} className="whitespace-nowrap">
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
                        <TableCell key={cell.id} className="whitespace-nowrap">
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

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Page {table.getState().pagination.pageIndex + 1} of{" "}
          {Math.max(1, table.getPageCount())}
        </p>
        <div className="flex items-center space-x-2">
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
    </div>
  );
}
