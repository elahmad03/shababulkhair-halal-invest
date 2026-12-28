"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  useListAdminManualDepositsQuery,
  type ManualDepositStatus,
} from "@/store/modules/wallet/walletApi";
import { DepositsTable } from "@/components/admin/deposits/DepositsTable";

type FilterTab = "ALL" | ManualDepositStatus;

function escapeCsvCell(val: string | number | null | undefined): string {
  const str = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminDepositsPage() {
  const [activeTab, setActiveTab] = useState<FilterTab>("PENDING");
  const [page, setPage] = useState(1);
  const limit = 20;

  const { data: response, isLoading, error } = useListAdminManualDepositsQuery({
    status: activeTab === "ALL" ? undefined : activeTab,
    page,
    limit,
  });

  const deposits = response?.data?.data ?? [];
  const counts = response?.data?.counts;
  const pagination = response?.data?.pagination;

  const totalCount =
    (counts?.PENDING ?? 0) + (counts?.APPROVED ?? 0) + (counts?.REJECTED ?? 0);

  const handleExport = () => {
    const header =
      "Reference,Member,Email,Amount (NGN),Sender,Bank Reference,Bank,Account,Status,Rejection Reason,Submitted At\n";
    const rows = deposits
      .map((d) =>
        [
          escapeCsvCell(d.transactionRef),
          escapeCsvCell(d.userName),
          escapeCsvCell(d.userEmail),
          (Number(d.amountKobo) / 100).toFixed(2),
          escapeCsvCell(d.senderName),
          escapeCsvCell(d.transferReference),
          escapeCsvCell(d.bankName),
          escapeCsvCell(d.accountNumber),
          escapeCsvCell(d.status),
          escapeCsvCell(d.rejectionReason),
          escapeCsvCell(d.createdAt),
        ].join(",")
      )
      .join("\n");

    const link = document.createElement("a");
    link.href =
      "data:text/csv;charset=utf-8," + encodeURIComponent(header + rows);
    link.download = `manual-deposits-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="mx-auto max-w-screen-lg p-4 md:p-6 space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-lg">
          <Link href="/admin/dashboard">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Deposit Verifications
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Verify member bank transfer receipts to Lotus Bank (1011031441)
              before crediting wallets.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={deposits.length === 0}
            className="rounded-lg self-start sm:self-auto"
          >
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {error && (
        <Card className="rounded-xl border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">
            Failed to load manual deposits. Please refresh and try again.
          </CardContent>
        </Card>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setActiveTab(val as FilterTab);
          setPage(1);
        }}
      >
        <TabsList className="grid w-full grid-cols-4 sm:w-auto sm:inline-grid">
          <TabsTrigger value="PENDING" className="gap-1.5">
            Pending
            <Badge className="border-transparent bg-secondary text-secondary-foreground px-1.5 py-0 text-[10px]">
              {counts?.PENDING ?? 0}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="APPROVED" className="gap-1.5">
            Approved
            <Badge className="border-transparent bg-primary/10 text-primary px-1.5 py-0 text-[10px]">
              {counts?.APPROVED ?? 0}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="REJECTED" className="gap-1.5">
            Rejected
            <Badge className="border-transparent bg-destructive/10 text-destructive px-1.5 py-0 text-[10px]">
              {counts?.REJECTED ?? 0}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="ALL" className="gap-1.5">
            All
            <Badge className="border-transparent bg-muted text-muted-foreground px-1.5 py-0 text-[10px]">
              {totalCount}
            </Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <DepositsTable
        deposits={deposits}
        isLoading={isLoading}
        pagination={pagination}
        onPageChange={setPage}
      />
    </div>
  );
}
