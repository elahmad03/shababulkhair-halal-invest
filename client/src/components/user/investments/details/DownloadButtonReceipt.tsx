"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateInvestmentReceiptPDF } from "@/lib/utils/Pdfgenerator";
import type {
  Cycle,
  ShareholderInvestment,
} from "@/store/modules/cycle/cycle.types";

interface UserProfileSimple {
  fullName: string;
  email?: string;
}

interface DownloadReceiptButtonProps {
  investment: ShareholderInvestment;
  cycle: Pick<
    Cycle,
    "cycleName" | "status" | "fundingOpensAt" | "activeStartsAt" | "activeEndsAt"
  >;
  user: UserProfileSimple;
  pricePerShare: bigint;
  variant?: "default" | "outline" | "secondary";
  className?: string;
}

const DownloadReceiptButton = ({
  investment,
  cycle,
  user,
  pricePerShare,
  variant = "default",
  className,
}: DownloadReceiptButtonProps) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      await generateInvestmentReceiptPDF({
        investmentId: investment.id,
        cycleName: cycle.cycleName,
        cycleStatus: String(cycle.status ?? "PENDING"),
        userName: user.fullName,
        userEmail: user.email,
        shares: Number(investment.sharesAllocated ?? 0),
        pricePerShare,
        amountInvested: BigInt(investment.amountInvestedKobo ?? "0"),
        profitEarned: BigInt(investment.profitEarnedKobo ?? "0"),
        investedAt: new Date(investment.createdAt),
        cycleStartDate: cycle.activeStartsAt
          ? new Date(cycle.activeStartsAt)
          : cycle.fundingOpensAt
          ? new Date(cycle.fundingOpensAt)
          : null,
        cycleEndDate: cycle.activeEndsAt ? new Date(cycle.activeEndsAt) : null,
      });
      toast.success("Receipt Downloaded", {
        description: "Your official investment receipt has been saved as PDF.",
      });
    } catch {
      toast.error("Download Failed", {
        description: "Unable to generate PDF receipt. Please try again.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button
      onClick={handleDownload}
      disabled={isGenerating}
      variant={variant}
      className={className ?? "w-full rounded-lg sm:w-auto"}
    >
      {isGenerating ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Generating PDF...
        </>
      ) : (
        <>
          <Download className="mr-2 h-4 w-4" />
          Download Receipt
        </>
      )}
    </Button>
  );
};

export default DownloadReceiptButton;
