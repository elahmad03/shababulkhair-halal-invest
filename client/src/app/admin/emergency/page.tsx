"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  EmergencyRequestsTable,
  EmergencyStatusTabs,
  type AdminEmergencyTabStatus,
} from "@/components/admin/emergency";
import { useListAdminEmergencyRequestsQuery } from "@/store/modules/emergency";

const statusMap: Record<
  AdminEmergencyTabStatus,
  "PENDING" | "APPROVED" | "PROCESSED" | "REJECTED"
> = {
  pending: "PENDING",
  approved: "APPROVED",
  processed: "PROCESSED",
  rejected: "REJECTED",
};

export default function AdminEmergencyRequestsPage() {
  const [activeStatus, setActiveStatus] =
    useState<AdminEmergencyTabStatus>("pending");
  const [page, setPage] = useState(1);
  const limit = 10;

  const { data: response, isLoading, error } =
    useListAdminEmergencyRequestsQuery({
      status: statusMap[activeStatus],
      page,
      limit,
    });

  const requests = response?.data?.data || [];
  const pagination = response?.data?.pagination;
  const counts = response?.data?.counts;

  const statusCounts = {
    pending: counts?.PENDING ?? 0,
    approved: counts?.APPROVED ?? 0,
    processed: (counts?.TRANSFERRED ?? 0) + (counts?.COMPLETED ?? 0),
    rejected: counts?.REJECTED ?? 0,
  };

  const handleExport = () => {
    const escapeCsv = (val: string | number | null | undefined) => {
      const str = String(val ?? "");
      return `"${str.replace(/"/g, '""')}"`;
    };

    const csv = requests
      .map((r) =>
        [
          escapeCsv(r.userName),
          escapeCsv(r.userEmail),
          (Number(r.amountKobo) / 100).toFixed(2),
          escapeCsv(r.reason),
          escapeCsv(r.status),
          escapeCsv(r.bankName),
          escapeCsv(r.accountNumber),
        ].join(",")
      )
      .join("\n");

    const header =
      "Name,Email,Amount (NGN),Reason,Status,Bank,Account\n";
    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/csv;charset=utf-8," + encodeURIComponent(header + csv)
    );
    element.setAttribute(
      "download",
      `emergency-requests-${new Date().toISOString()}.csv`
    );
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="mx-auto max-w-screen-lg space-y-6 p-4 md:p-6">
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-lg">
          <Link href="/admin/dashboard">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Emergency Disbursements
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Review urgent member disbursement requests and manage payouts
            </p>
          </div>

          <Button
            onClick={handleExport}
            variant="outline"
            className="w-full rounded-lg md:w-auto"
            disabled={requests.length === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {error && (
        <Card className="rounded-xl border-destructive/40 bg-destructive/5">
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load emergency requests. Please try again.
          </CardContent>
        </Card>
      )}

      <EmergencyStatusTabs
        activeStatus={activeStatus}
        onChange={(status) => {
          setActiveStatus(status);
          setPage(1);
        }}
        counts={statusCounts}
      />

      <EmergencyRequestsTable
        requests={requests}
        isLoading={isLoading}
        pagination={pagination}
        onPageChange={setPage}
      />
    </div>
  );
}
