import { format } from "date-fns";

export interface InvestmentReceiptData {
  investmentId: string;
  cycleName: string;
  cycleStatus: string;
  userName: string;
  userEmail?: string;
  shares: number | bigint;
  pricePerShare: bigint;
  amountInvested: bigint;
  profitEarned: bigint;
  investedAt: Date;
  cycleStartDate: Date | null;
  cycleEndDate: Date | null;
}

function formatPdfNaira(kobo: bigint): string {
  const ngn = Number(kobo) / 100;
  return `NGN ${ngn.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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

export const generateInvestmentReceiptPDF = async (
  data: InvestmentReceiptData
) => {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([
    import("jspdf"),
    loadLogoDataUrl(),
  ]);

  const doc = new jsPDF();

  const brandGreen: [number, number, number] = [16, 120, 82];
  const darkText: [number, number, number] = [31, 41, 55];
  const mutedText: [number, number, number] = [107, 114, 128];
  const borderColor: [number, number, number] = [209, 213, 219];

  // Header Banner
  doc.setFillColor(...brandGreen);
  doc.rect(0, 0, 210, 42, "F");

  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.rect(18, 9, 24, 24, "F");
      const imageDoc = doc as unknown as {
        addImage?: (
          imageData: string,
          format: string,
          x: number,
          y: number,
          width: number,
          height: number
        ) => void;
      };
      imageDoc.addImage?.(logoDataUrl, "PNG", 20, 11, 20, 20);
    } catch {
      // Skip logo if image decoding fails
    }
  }

  const titleX = logoDataUrl ? 50 : 20;
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("INVESTMENT RECEIPT", titleX, 20);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Shababul Khair Halal Investment Cooperative", titleX, 28);

  // Receipt Meta
  doc.setTextColor(...mutedText);
  doc.setFontSize(9);
  doc.text(`Receipt Ref: ${data.investmentId}`, 20, 54);
  doc.text(
    `Generated: ${format(new Date(), "MMM dd, yyyy 'at' h:mm a")}`,
    20,
    60
  );

  doc.setDrawColor(...borderColor);
  doc.line(20, 66, 190, 66);

  // Investor Information
  doc.setTextColor(...darkText);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("INVESTOR INFORMATION", 20, 78);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Member Name: ${data.userName}`, 20, 87);
  if (data.userEmail) {
    doc.text(`Email: ${data.userEmail}`, 20, 94);
  }
  doc.text(
    `Investment Date: ${format(data.investedAt, "MMMM dd, yyyy")}`,
    20,
    data.userEmail ? 101 : 94
  );

  // Cycle Information
  const cycleStartY = data.userEmail ? 117 : 110;
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("INVESTMENT CYCLE", 20, cycleStartY);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Cycle: ${data.cycleName}`, 20, cycleStartY + 9);
  doc.text(
    `Status: ${data.cycleStatus.replace(/_/g, " ").toUpperCase()}`,
    20,
    cycleStartY + 16
  );
  if (data.cycleStartDate && data.cycleEndDate) {
    doc.text(
      `Period: ${format(new Date(data.cycleStartDate), "MMM dd, yyyy")} - ${format(
        new Date(data.cycleEndDate),
        "MMM dd, yyyy"
      )}`,
      20,
      cycleStartY + 23
    );
  }

  // Investment Details Box
  const boxY = cycleStartY + 36;
  doc.setDrawColor(...brandGreen);
  doc.setLineWidth(0.5);
  doc.rect(20, boxY, 170, 52);

  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...darkText);
  doc.text("SHAREHOLDING DETAILS", 26, boxY + 11);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Price Per Share:", 26, boxY + 23);
  doc.text("Shares Allocated:", 26, boxY + 32);
  doc.text("Total Principal Invested:", 26, boxY + 41);

  doc.setFont("helvetica", "bold");
  doc.text(formatPdfNaira(data.pricePerShare), 184, boxY + 23, {
    align: "right",
  });
  doc.text(Number(data.shares).toLocaleString(), 184, boxY + 32, {
    align: "right",
  });
  doc.text(formatPdfNaira(data.amountInvested), 184, boxY + 41, {
    align: "right",
  });

  // Performance Section (when profit has been distributed)
  const isCompletedOrDistributed =
    data.cycleStatus.toUpperCase() === "COMPLETED" || data.profitEarned > 0n;

  let nextY = boxY + 62;
  if (isCompletedOrDistributed && data.profitEarned > 0n) {
    doc.setFillColor(240, 253, 244);
    doc.rect(20, nextY, 170, 36, "F");
    doc.setDrawColor(...brandGreen);
    doc.rect(20, nextY, 170, 36);

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...brandGreen);
    doc.text("PROFIT & SETTLEMENT SUMMARY", 26, nextY + 11);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...darkText);
    doc.text("Net Profit Earned:", 26, nextY + 22);
    doc.text("Total Return (Principal + Profit):", 26, nextY + 30);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...brandGreen);
    doc.text(`+${formatPdfNaira(data.profitEarned)}`, 184, nextY + 22, {
      align: "right",
    });
    doc.setTextColor(...darkText);
    doc.text(
      formatPdfNaira(data.amountInvested + data.profitEarned),
      184,
      nextY + 30,
      { align: "right" }
    );

    nextY += 46;
  }

  // Footer
  const footerY = Math.max(nextY + 14, 265);
  doc.setDrawColor(...borderColor);
  doc.line(20, footerY - 6, 190, footerY - 6);

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...mutedText);
  doc.text(
    "Official electronic investment receipt issued by Shababul Khair Halal Investment Cooperative.",
    105,
    footerY,
    { align: "center" }
  );
  doc.text(
    "For inquiries, contact shababulkhairskb@gmail.com",
    105,
    footerY + 5,
    { align: "center" }
  );

  doc.save(
    `ShababulKhair-Receipt-${data.investmentId.slice(0, 8)}-${format(
      new Date(),
      "yyyy-MM-dd"
    )}.pdf`
  );
};
