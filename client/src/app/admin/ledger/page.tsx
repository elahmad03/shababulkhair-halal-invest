"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Download, Plus, RefreshCw, X } from "lucide-react";
import HeaderBox from "@/components/common/HeaderBox";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LedgerStatsCards,
  CreateLedgerEntryModal,
  OrgLedgerTable,
} from "@/components/admin/ledger";
import {
  useGetOrgLedgerQuery,
  type LedgerEntryType,
} from "@/store/modules/ledger";
import { useListCyclesQuery } from "@/store/modules/cycle/cycleApi";
import type { Cycle } from "@/store/modules/cycle/cycle.types";
import { koboToNgn } from "@/lib/utils";

type EntryTypeFilter = "ALL" | LedgerEntryType;

function sanitizeCsvCell(value: string): string {
  const str = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export default function AdminOrganizationalLedgerPage() {
  const [entryTypeFilter, setEntryTypeFilter] = useState<EntryTypeFilter>("ALL");
  const [cycleIdFilter, setCycleIdFilter] = useState<string>("ALL");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const limit = 20;

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalDefaultType, setModalDefaultType] = useState<LedgerEntryType>("EXPENSE");

  const { data: cyclesData } = useListCyclesQuery({ limit: 50 });

  const cycles = useMemo<Cycle[]>(() => {
    const raw = cyclesData?.data?.cycles ?? cyclesData?.data?.data ?? [];
    return Array.isArray(raw) ? raw : [];
  }, [cyclesData]);

  const queryFilters = useMemo(() => {
    return {
      ...(entryTypeFilter !== "ALL" ? { entryType: entryTypeFilter } : {}),
      ...(cycleIdFilter !== "ALL" ? { cycleId: cycleIdFilter } : {}),
      ...(startDate
        ? { startDate: new Date(`${startDate}T00:00:00.000Z`).toISOString() }
        : {}),
      ...(endDate
        ? { endDate: new Date(`${endDate}T23:59:59.999Z`).toISOString() }
        : {}),
      page,
      limit,
    };
  }, [entryTypeFilter, cycleIdFilter, startDate, endDate, page]);

  const {
    data: ledgerResponse,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetOrgLedgerQuery(queryFilters);

  const entries = ledgerResponse?.data?.data ?? [];
  const meta = ledgerResponse?.data?.meta;
  const summary = ledgerResponse?.data?.summary;

  const hasActiveFilters =
    entryTypeFilter !== "ALL" ||
    cycleIdFilter !== "ALL" ||
    startDate !== "" ||
    endDate !== "";

  const handleClearFilters = () => {
    setEntryTypeFilter("ALL");
    setCycleIdFilter("ALL");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const openModalWithType = (type: LedgerEntryType) => {
    setModalDefaultType(type);
    setIsModalOpen(true);
  };

  const handleExportCsv = () => {
    if (entries.length === 0) return;

    const header = [
      "Date",
      "Entry Type",
      "Source / Description",
      "Related Cycle",
      "Amount (NGN)",
      "Running Balance (NGN)",
      "Recorded By",
    ].join(",");

    const rows = entries.map((entry) => {
      const recordedBy = entry.recordedBy
        ? `${entry.recordedBy.firstName} ${entry.recordedBy.lastName}`.trim()
        : "-";
      return [
        sanitizeCsvCell(new Date(entry.date).toISOString().split("T")[0]),
        sanitizeCsvCell(entry.entryType),
        sanitizeCsvCell(entry.source),
        sanitizeCsvCell(entry.cycle?.cycleName ?? "General"),
        sanitizeCsvCell(koboToNgn(entry.amountKobo).toFixed(2)),
        sanitizeCsvCell(koboToNgn(entry.runningBalanceKobo).toFixed(2)),
        sanitizeCsvCell(recordedBy),
      ].join(",");
    });

    const csvContent = `${header}\n${rows.join("\n")}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `org-ledger-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex max-w-screen-lg flex-col gap-4 p-4 md:gap-6 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <HeaderBox
          title="Organizational Ledger"
          subtext="Track all organizational income, expenses, and running balance"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="rounded-lg"
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => openModalWithType("INCOME")}
            className="rounded-lg"
          >
            <Plus className="mr-2 h-4 w-4" />
            Record Income
          </Button>
          <Button
            onClick={() => openModalWithType("EXPENSE")}
            className="rounded-lg"
          >
            <Plus className="mr-2 h-4 w-4" />
            Record Expense
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <LedgerStatsCards summary={summary} isLoading={isLoading} />

      {/* Filters */}
      <Card className="rounded-xl border-border bg-card">
        <CardContent className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Entry Type</Label>
              <Tabs
                value={entryTypeFilter}
                onValueChange={(val) => {
                  setEntryTypeFilter(val as EntryTypeFilter);
                  setPage(1);
                }}
              >
                <TabsList className="rounded-lg">
                  <TabsTrigger value="ALL" className="rounded-md">
                    All
                  </TabsTrigger>
                  <TabsTrigger value="INCOME" className="rounded-md">
                    Income
                  </TabsTrigger>
                  <TabsTrigger value="EXPENSE" className="rounded-md">
                    Expense
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:flex md:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="filter-cycle" className="text-xs text-muted-foreground">
                  Investment Cycle
                </Label>
                <Select
                  value={cycleIdFilter}
                  onValueChange={(val) => {
                    setCycleIdFilter(val);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="filter-cycle"
                    className="w-full rounded-lg border-input bg-background md:w-[200px]"
                  >
                    <SelectValue placeholder="All Cycles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Cycles</SelectItem>
                    {cycles.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.cycleName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="filter-start-date" className="text-xs text-muted-foreground">
                  From
                </Label>
                <Input
                  id="filter-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border-input bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="filter-end-date" className="text-xs text-muted-foreground">
                  To
                </Label>
                <Input
                  id="filter-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border-input bg-background"
                />
              </div>

              {hasActiveFilters && (
                <Button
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
        </CardContent>
      </Card>

      {/* Error State */}
      {error && (
        <Card className="rounded-xl border-destructive/40 bg-destructive/10">
          <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Failed to load organizational ledger entries.</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="rounded-lg"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Ledger Table */}
      <OrgLedgerTable
        entries={entries}
        isLoading={isLoading}
        page={meta?.page ?? page}
        totalPages={meta?.totalPages ?? 1}
        total={meta?.total ?? entries.length}
        onPageChange={setPage}
        onCreateExpenseClick={() => openModalWithType("EXPENSE")}
      />

      {/* Create Expense / Income Modal */}
      <CreateLedgerEntryModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        defaultEntryType={modalDefaultType}
        cycles={cycles}
      />
    </div>
  );
}
