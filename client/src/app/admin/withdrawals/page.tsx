// src/app/(admin)/withdrawals/page.tsx
'use client';

import { useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { StatusTabs } from '@/components/admin/withdrawals/StatusTab';
import { WithdrawalAnalyticsCards } from '@/components/admin/withdrawals/WithdrawalAnalyticsCards';
import { WithdrawalsTable } from '@/components/admin/withdrawals/WithdrawalsTable';
import { useListWithdrawalsQuery } from '@/store/modules/wallet/walletApi';
import { Card, CardContent } from '@/components/ui/card';

const reverseStatusMap: Record<"pending" | "approved" | "processed" | "rejected", "PENDING" | "APPROVED" | "PROCESSED" | "REJECTED"> = {
  pending: "PENDING",
  approved: "APPROVED",
  processed: "PROCESSED",
  rejected: "REJECTED",
};

type WithdrawalStatus = "pending" | "approved" | "processed" | "rejected";

export default function AdminWithdrawalsPage() {
  const [activeStatus, setActiveStatus] = useState<WithdrawalStatus>('pending');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Fetch withdrawals from server based on status
  const { data: response, isLoading, error } = useListWithdrawalsQuery({
    status: reverseStatusMap[activeStatus],
    page,
    limit,
  });

  const withdrawals = response?.data?.data || [];
  const pagination = response?.data?.pagination;
  const counts = response?.data?.counts;
  const analytics = response?.data?.analytics;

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

    const csv = withdrawals
      .map((w) =>
        [
          escapeCsv(w.userName),
          escapeCsv(w.userEmail),
          (Number(w.amountKobo) / 100).toFixed(2),
          escapeCsv(w.status),
          escapeCsv(w.bankName),
          escapeCsv(w.accountNumber),
        ].join(",")
      )
      .join("\n");

    const header = "Name,Email,Amount (NGN),Status,Bank,Account\n";
    const element = document.createElement('a');
    element.setAttribute(
      'href',
      'data:text/csv;charset=utf-8,' + encodeURIComponent(header + csv)
    );
    element.setAttribute('download', `withdrawals-${new Date().toISOString()}.csv`);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <Link href="/admin/dashboard">
            <Button variant="ghost" className="mb-4 -ml-2">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent">
                Withdrawal Requests
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Review and manage user payout requests
              </p>
            </div>
            <Button
              onClick={handleExport}
              variant="outline"
              className="flex items-center gap-2"
              disabled={withdrawals.length === 0}
            >
              <Download className="h-4 w-4" />
              Export Data
            </Button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <Card className="mb-6 rounded-xl border-destructive/40 bg-destructive/10">
            <CardContent className="pt-6 text-sm text-destructive">
              Failed to load withdrawals. Please try again.
            </CardContent>
          </Card>
        )}

        {/* Withdrawal Analytics */}
        <div className="mb-6">
          <WithdrawalAnalyticsCards
            analytics={analytics}
            counts={counts}
            isLoading={isLoading}
          />
        </div>

        {/* Status Tabs */}
        <div className="mb-6">
          <StatusTabs
            activeStatus={activeStatus}
            onChange={(status) => {
              setActiveStatus(status);
              setPage(1);
            }}
            counts={statusCounts}
          />
        </div>

        {/* Withdrawals Table */}
        <WithdrawalsTable
          withdrawals={withdrawals}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}