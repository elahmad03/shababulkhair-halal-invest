import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";
import type { PlatformAnalyticsData } from "@/store/modules/dashboard";

function escapeCsvCell(val: string | number | null | undefined): string {
  const str = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function koboToNairaFixed(kobo: string): string {
  return (Number(BigInt(kobo || "0")) / 100).toFixed(2);
}

export function exportPlatformAnalyticsCsv(data: PlatformAnalyticsData): void {
  const lines: string[] = [];

  lines.push("SHABABUL KHAIR HALAL INVESTMENT LTD — PLATFORM ANALYTICS REPORT");
  lines.push(
    `Generated At,${escapeCsvCell(format(new Date(data.generatedAt), "yyyy-MM-dd HH:mm:ss"))},Range,${escapeCsvCell(data.filters.range)}`
  );
  lines.push("");

  // Executive Summary
  lines.push("EXECUTIVE SUMMARY");
  lines.push("Metric,Amount (NGN)");
  lines.push(`Total Assets Under Management,${koboToNairaFixed(data.summary.totalAumKobo)}`);
  lines.push(`Spendable Wallet Liquidity,${koboToNairaFixed(data.summary.spendableWalletKobo)}`);
  lines.push(`Locked Wallet Balance,${koboToNairaFixed(data.summary.lockedWalletKobo)}`);
  lines.push(`Total Capital Invested,${koboToNairaFixed(data.summary.totalCapitalInvestedKobo)}`);
  lines.push(`Total Profit Distributed,${koboToNairaFixed(data.summary.totalProfitDistributedKobo)}`);
  lines.push(`Investor Profit Pool,${koboToNairaFixed(data.summary.totalInvestorProfitKobo)}`);
  lines.push(`Organization Profit Share,${koboToNairaFixed(data.summary.totalOrgProfitKobo)}`);
  lines.push(`Total Approved Deposits,${koboToNairaFixed(data.summary.totalDepositsKobo)}`);
  lines.push(`Total Processed Payouts,${koboToNairaFixed(data.summary.totalPayoutsKobo)}`);
  lines.push(`Org Ledger Income (Range),${koboToNairaFixed(data.summary.ledgerIncomeKobo)}`);
  lines.push(`Org Ledger Expense (Range),${koboToNairaFixed(data.summary.ledgerExpenseKobo)}`);
  lines.push(`Net Org Ledger Balance,${koboToNairaFixed(data.summary.netLedgerBalanceKobo)}`);
  lines.push(`Total Users,${data.summary.totalUsers}`);
  lines.push(`Active Investors,${data.summary.activeInvestors}`);
  lines.push(`Verified KYC Users,${data.summary.verifiedKycUsers}`);
  lines.push("");

  // Cashflow Series
  lines.push("MONTHLY CASHFLOW");
  lines.push("Period,Deposits (NGN),Investments (NGN),Profit Distributions (NGN),Payouts (NGN)");
  for (const row of data.cashflowSeries) {
    lines.push(
      [
        escapeCsvCell(row.label),
        koboToNairaFixed(row.depositsKobo),
        koboToNairaFixed(row.investmentsKobo),
        koboToNairaFixed(row.profitsKobo),
        koboToNairaFixed(row.withdrawalsKobo),
      ].join(",")
    );
  }
  lines.push("");

  // Cycle Performance
  lines.push("INVESTMENT CYCLES");
  lines.push(
    "Cycle,Status,Investors,Shares,Capital Raised (NGN),Venture Allocated (NGN),Expected Profit (NGN),Realized Profit (NGN),Investor Pool (NGN),Org Share (NGN)"
  );
  for (const c of data.cyclePerformance) {
    lines.push(
      [
        escapeCsvCell(c.cycleName),
        escapeCsvCell(c.status),
        c.investorCount,
        escapeCsvCell(c.sharesAllocated),
        koboToNairaFixed(c.capitalRaisedKobo),
        koboToNairaFixed(c.ventureAllocatedKobo),
        koboToNairaFixed(c.expectedProfitKobo),
        koboToNairaFixed(c.realizedProfitKobo),
        koboToNairaFixed(c.investorPoolKobo),
        koboToNairaFixed(c.orgShareKobo),
      ].join(",")
    );
  }
  lines.push("");

  // Ventures
  lines.push("BUSINESS VENTURES");
  lines.push("Company,Cycle,Status,Allocated (NGN),Expected Profit (NGN),Realized Profit (NGN),ROI (%)");
  for (const v of data.venturesReport) {
    lines.push(
      [
        escapeCsvCell(v.companyName),
        escapeCsvCell(v.cycleName),
        escapeCsvCell(v.status),
        koboToNairaFixed(v.allocatedAmountKobo),
        koboToNairaFixed(v.expectedProfitKobo),
        koboToNairaFixed(v.profitRealizedKobo),
        v.roiPercentage.toFixed(2),
      ].join(",")
    );
  }

  const csvContent = lines.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `shababul-khair-platform-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function loadLogoDataUrl(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const response = await fetch("/logo.png");
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function pdfCurrency(kobo: string): string {
  return formatCurrency(kobo).replace("₦", "NGN ");
}

export async function exportPlatformAnalyticsPdf(data: PlatformAnalyticsData): Promise<void> {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([
    import("jspdf"),
    loadLogoDataUrl(),
  ]);

  const doc = new jsPDF();
  const brandGreen: [number, number, number] = [16, 120, 82];
  const darkText: [number, number, number] = [31, 41, 55];
  const mutedText: [number, number, number] = [107, 114, 128];
  const borderColor: [number, number, number] = [209, 213, 219];

  // Banner
  doc.setFillColor(...brandGreen);
  doc.rect(0, 0, 210, 38, "F");

  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.rect(16, 7, 24, 24, "F");
      const imageDoc = doc as unknown as {
        addImage?: (
          imageData: string,
          format: string,
          x: number,
          y: number,
          w: number,
          h: number
        ) => void;
      };
      imageDoc.addImage?.(logoDataUrl, "PNG", 18, 9, 20, 20);
    } catch {
      // Skip logo if image load fails
    }
  }

  const titleX = logoDataUrl ? 48 : 16;
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("PLATFORM ANALYTICS & FINANCIAL REPORT", titleX, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Shababul Khair Halal Investment Ltd", titleX, 26);

  let y = 48;
  doc.setTextColor(...mutedText);
  doc.setFontSize(9);
  doc.text(
    `Generated: ${format(new Date(data.generatedAt), "MMM dd, yyyy 'at' h:mm a")}   |   Range: ${data.filters.range.toUpperCase()}`,
    16,
    y
  );
  y += 6;
  doc.setDrawColor(...borderColor);
  doc.line(16, y, 194, y);
  y += 10;

  const ensureSpace = (needed: number) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 20;
    }
  };

  // Executive KPIs
  doc.setTextColor(...darkText);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("EXECUTIVE SUMMARY", 16, y);
  y += 8;

  const summaryRows: Array<[string, string]> = [
    ["Total Assets Under Management (AUM)", pdfCurrency(data.summary.totalAumKobo)],
    ["Spendable Wallet Liquidity", pdfCurrency(data.summary.spendableWalletKobo)],
    ["Locked Wallet Balance", pdfCurrency(data.summary.lockedWalletKobo)],
    ["Total Capital Invested Across Cycles", pdfCurrency(data.summary.totalCapitalInvestedKobo)],
    ["Total Profit Distributed", pdfCurrency(data.summary.totalProfitDistributedKobo)],
    ["Investor Profit Pool / Org Share", `${pdfCurrency(data.summary.totalInvestorProfitKobo)} / ${pdfCurrency(data.summary.totalOrgProfitKobo)}`],
    ["Net Org Ledger Balance", pdfCurrency(data.summary.netLedgerBalanceKobo)],
    ["Registered Users / Verified KYC / Active Investors", `${data.summary.totalUsers} / ${data.summary.verifiedKycUsers} / ${data.summary.activeInvestors}`],
  ];

  doc.setFontSize(9.5);
  for (const [label, value] of summaryRows) {
    ensureSpace(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...mutedText);
    doc.text(label, 16, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...darkText);
    doc.text(value, 194, y, { align: "right" });
    y += 7;
  }

  y += 6;
  ensureSpace(24);
  doc.setDrawColor(...borderColor);
  doc.line(16, y, 194, y);
  y += 10;

  // Cycle Breakdown
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...darkText);
  doc.text("INVESTMENT CYCLE PERFORMANCE", 16, y);
  y += 8;

  if (data.cyclePerformance.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...mutedText);
    doc.text("No cycles match the selected filter.", 16, y);
    y += 8;
  } else {
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.text("Cycle", 16, y);
    doc.text("Status", 72, y);
    doc.text("Raised", 125, y, { align: "right" });
    doc.text("Realized Profit", 194, y, { align: "right" });
    y += 5;
    doc.line(16, y, 194, y);
    y += 5;

    for (const c of data.cyclePerformance) {
      ensureSpace(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...darkText);
      doc.text(c.cycleName.slice(0, 28), 16, y);
      doc.setTextColor(...mutedText);
      doc.text(c.status, 72, y);
      doc.setTextColor(...darkText);
      doc.text(pdfCurrency(c.capitalRaisedKobo), 125, y, { align: "right" });
      doc.text(pdfCurrency(c.realizedProfitKobo), 194, y, { align: "right" });
      y += 6.5;
    }
  }

  y += 6;
  ensureSpace(24);
  doc.setDrawColor(...borderColor);
  doc.line(16, y, 194, y);
  y += 10;

  // Operations Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...darkText);
  doc.text("OPERATIONS & COMPLIANCE PIPELINE", 16, y);
  y += 8;

  doc.setFontSize(9.5);
  for (const w of data.operationsPipeline.withdrawals) {
    ensureSpace(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...mutedText);
    doc.text(`Withdrawals — ${w.status} (${w.count})`, 16, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...darkText);
    doc.text(pdfCurrency(w.amountKobo), 194, y, { align: "right" });
    y += 7;
  }

  for (const d of data.operationsPipeline.manualDeposits) {
    ensureSpace(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...mutedText);
    doc.text(`Manual Deposits — ${d.status} (${d.count})`, 16, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...darkText);
    doc.text(pdfCurrency(d.amountKobo), 194, y, { align: "right" });
    y += 7;
  }

  doc.save(`shababul-khair-platform-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
