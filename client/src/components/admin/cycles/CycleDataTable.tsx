"use client";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  getSortedRowModel,
  SortingState,
} from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { columns, type CycleWithStats } from "./Columns";
import { useListCyclesQuery } from "@/store/modules/cycle/cycleApi";
import { AlertCircle, Loader2, Search, X } from "lucide-react";

export function CyclesDataTable() {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const limit = 10;

  useEffect(() => {
    const trimmed = searchInput.trim();
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setPage(1);
        }
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError } = useListCyclesQuery({
    page,
    limit,
    ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  });

  // Safe transformation aligned with the 4-stage timeline schema
  const cyclesWithStats = useMemo<CycleWithStats[]>(() => {
    const rawData = data?.data;
    const cycles = Array.isArray(rawData)
      ? rawData
      : (rawData?.cycles || rawData?.data || []);

    if (!cycles || !Array.isArray(cycles)) return [];

    return cycles.map((cycle: any) => ({
      id: cycle.id,
      name: cycle.cycleName,
      status: cycle.status,
      pricePerShare: BigInt(cycle.pricePerShareKobo ?? 0),
      totalInvested: BigInt(cycle.totalInvestedKobo ?? 0),
      investorCount: cycle._count?.investments ?? 0,

      // Updated timeline fields
      fundingOpensAt: cycle.fundingOpensAt ?? null,
      fundingClosesAt: cycle.fundingClosesAt ?? null,
      activeStartsAt: cycle.activeStartsAt ?? null,
      activeEndsAt: cycle.activeEndsAt ?? null,

      createdAt: cycle.createdAt,
    }));
  }, [data]);

  const total = data?.data?.total ?? cyclesWithStats.length;
  const totalPages =
    data?.data?.totalPages ?? Math.max(1, Math.ceil(total / limit));

  const table = useReactTable({
    data: cyclesWithStats,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    manualPagination: true,
    pageCount: totalPages,
    state: {
      sorting,
    },
  });

  const hasActiveFilters = searchInput.trim() !== "" || statusFilter !== "ALL";

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setPage(1);
  };

  // Semantic Error State
  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/20 bg-destructive/10 p-8 text-center text-destructive">
        <AlertCircle className="mb-3 h-8 w-8" />
        <p className="text-sm font-medium">Failed to load investment cycles.</p>
        <p className="text-xs opacity-80">Please check your connection and try again.</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 p-4">
      {/* Table Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          {isFetching && !isLoading ? (
            <Loader2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />
          ) : (
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          )}
          <Input
            placeholder="Search all cycles by name..."
            value={searchInput}
            onChange={(event) => {
              const next = event.target.value;
              setSearchInput(next);
              if (next === "") {
                setDebouncedSearch("");
                setPage(1);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                const trimmed = searchInput.trim();
                if (trimmed !== debouncedSearch) {
                  setDebouncedSearch(trimmed);
                  setPage(1);
                }
              }
            }}
            className="w-full rounded-lg pl-9 pr-8"
            aria-label="Search cycles"
          />
          {searchInput && (
            <button
              type="button"
              aria-label="Clear cycle search"
              onClick={() => {
                setSearchInput("");
                setDebouncedSearch("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full rounded-lg sm:w-[190px]" aria-label="Filter cycles by status">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="OPEN_FOR_INVESTMENT">Open for Investment</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="CLOSING">Closing</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="mr-1 h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Main Data Table */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Investment cycles table"
        className="overflow-x-auto rounded-md border bg-card"
      >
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
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-muted-foreground"
                >
                  <div className="flex flex-col items-center justify-center">
                    <Loader2 className="mb-2 h-6 w-6 animate-spin" />
                    <p className="text-sm">Loading cycles...</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className="transition-colors hover:bg-muted/50"
                >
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
                  className="h-32 text-center text-muted-foreground"
                >
                  No investment cycles found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Server Pagination Controls */}
      <div className="flex flex-col items-center justify-between gap-2 py-2 sm:flex-row">
        <p className="text-xs text-muted-foreground">
          Page {page} of {Math.max(1, totalPages)} ({total} total{" "}
          {total === 1 ? "cycle" : "cycles"})
        </p>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
