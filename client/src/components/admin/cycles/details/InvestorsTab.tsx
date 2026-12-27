"use client";

import { useMemo } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InvestorsTable } from "./InvestorsTable";
import { Investor } from "@/lib/types/cycle";
import { formatCurrency } from "@/lib/utils";

interface InvestorsTabProps {
  investors: Investor[];
  cycleName?: string;
  investorPool?: bigint;
}

/**
 * Neutralizes formula triggers for CSV exports (OWASP CWE-1236 / CSV Injection).
 * If a cell begins with '=', '+', '-', '@', '\t', or '\r', spreadsheet software
 * interprets it as a formula. We prepend a single quote (') to force literal interpretation
 * and escape internal double quotes.
 */
function sanitizeCsvCell(value: unknown): string {
  if (value == null) return '""';
  const str = String(value);
  const formulaTriggers = ["=", "+", "-", "@", "\t", "\r"];
  let safeStr = str;
  if (formulaTriggers.some((prefix) => safeStr.startsWith(prefix))) {
    safeStr = `'${safeStr}`;
  }
  return `"${safeStr.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const csvContent = [
    headers.join(","),
    ...rows.map((row) => row.join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function InvestorsTab({ investors, cycleName, investorPool }: InvestorsTabProps) {
  const summary = useMemo(() => {
    return investors.reduce(
      (acc, inv) => ({
        totalShares: acc.totalShares + inv.shares,
        totalAmountInvested: acc.totalAmountInvested + inv.amountInvested,
        totalProfitEarned: acc.totalProfitEarned + (inv.profitEarned ?? 0n),
        totalAmountWithProfit:
          acc.totalAmountWithProfit + (inv.amountWithProfit ?? inv.amountInvested),
        totalWithdraw: acc.totalWithdraw + inv.withdraw,
        totalNewCapital: acc.totalNewCapital + inv.newCapital,
      }),
      {
        totalShares: 0,
        totalAmountInvested: 0n,
        totalProfitEarned: 0n,
        totalAmountWithProfit: 0n,
        totalWithdraw: 0n,
        totalNewCapital: 0n,
      }
    );
  }, [investors]);

  const handleExportCSV = () => {
    if (investors.length === 0) return;
    const headers = [
      "Member Name",
      "Contact",
      "Shares",
      "Amount Invested",
      "Share %",
      "Profit Earned",
      "Amount with Profit",
      "Withdraw",
      "New Capital",
    ].map(sanitizeCsvCell);

    const rows = investors.map((inv) => [
      sanitizeCsvCell(inv.memberName),
      sanitizeCsvCell(inv.contact || "—"),
      sanitizeCsvCell(inv.shares),
      sanitizeCsvCell(formatCurrency(inv.amountInvested)),
      sanitizeCsvCell(`${inv.sharePercentage.toFixed(2)}%`),
      sanitizeCsvCell(formatCurrency(inv.profitEarned ?? 0n)),
      sanitizeCsvCell(formatCurrency(inv.amountWithProfit ?? inv.amountInvested)),
      sanitizeCsvCell(formatCurrency(inv.withdraw)),
      sanitizeCsvCell(formatCurrency(inv.newCapital)),
    ]);

    downloadCsv(`investors-${Date.now()}.csv`, headers, rows);
  };

  const handleExportSummaryCSV = () => {
    if (investors.length === 0) return;
    const investorsPoolProfit = investorPool ?? summary.totalProfitEarned;
    const headers = [
      "Cycle Name",
      "Total Investors",
      "Total Amount",
      "Total Shares",
      "Profit Realized (Investors Pool)",
      "Total Amount with Profit",
      "Total Withdraw",
      "Total New Capital",
    ].map(sanitizeCsvCell);

    const rows = [
      [
        sanitizeCsvCell(cycleName || "Cycle"),
        sanitizeCsvCell(investors.length),
        sanitizeCsvCell(formatCurrency(summary.totalAmountInvested)),
        sanitizeCsvCell(summary.totalShares),
        sanitizeCsvCell(formatCurrency(investorsPoolProfit)),
        sanitizeCsvCell(formatCurrency(summary.totalAmountWithProfit)),
        sanitizeCsvCell(formatCurrency(summary.totalWithdraw)),
        sanitizeCsvCell(formatCurrency(summary.totalNewCapital)),
      ],
    ];

    downloadCsv(`investors-summary-${Date.now()}.csv`, headers, rows);
  };

  return (
    <Card className="border bg-card text-card-foreground">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-foreground">Investor List</CardTitle>
            <CardDescription className="text-muted-foreground">
              {investors.length} shareholders in this cycle
            </CardDescription>
          </div>
          {investors.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={handleExportSummaryCSV}
                variant="outline"
                size="sm"
                className="rounded-lg"
              >
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Export Summary CSV
              </Button>
              <Button
                onClick={handleExportCSV}
                variant="outline"
                size="sm"
                className="rounded-lg"
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </div>
          )}
        </div>

        {investors.length > 0 && (
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Total Amount</p>
              <p className="truncate font-mono text-sm font-semibold text-foreground">
                {formatCurrency(summary.totalAmountInvested)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Total Shares</p>
              <p className="truncate font-mono text-sm font-semibold text-foreground">
                {summary.totalShares.toLocaleString()}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                Profit Realized (Investors Pool)
              </p>
              <p className="truncate font-mono text-sm font-semibold text-primary">
                {formatCurrency(investorPool ?? summary.totalProfitEarned)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Total Withdraw</p>
              <p className="truncate font-mono text-sm font-semibold text-foreground">
                {formatCurrency(summary.totalWithdraw)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Total New Capital</p>
              <p className="truncate font-mono text-sm font-semibold text-primary">
                {formatCurrency(summary.totalNewCapital)}
              </p>
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent>
        <InvestorsTable data={investors} />
      </CardContent>
    </Card>
  );
}
