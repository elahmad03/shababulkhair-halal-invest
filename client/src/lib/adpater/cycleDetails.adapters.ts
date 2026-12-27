// src/lib/adpater/cycleDetails.adapters.ts
import { CycleDetails, mapStatus } from "@/lib/types/cycle";

/**
 * Safely converts stringified or numeric server values to BigInt Kobo without throwing
 * on missing, nullish, or fractional values (adhering to TC39 BigInt constraints).
 */
export function toKoboBigInt(val: unknown): bigint {
  if (val == null) return 0n;
  if (typeof val === "bigint") return val;
  if (typeof val === "number") {
    return BigInt(Math.trunc(val));
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return 0n;
    // Strip any fractional part to prevent SyntaxError: Cannot convert fractional string to a BigInt
    const intPart = trimmed.split(".")[0];
    try {
      return BigInt(intPart);
    } catch {
      return 0n;
    }
  }
  return 0n;
}

function maskContactFallback(email?: string | null, phoneNumber?: string | null): string {
  if (email && email.trim()) {
    const [local, domain] = email.trim().split("@");
    if (!domain) return "***";
    if (local.length >= 4) return `${local.slice(0, 2)}***${local.slice(-2)}@${domain}`;
    if (local.length >= 2) return `${local[0]}***${local.slice(-1)}@${domain}`;
    return `***@${domain}`;
  }
  if (phoneNumber && phoneNumber.trim()) {
    const trimmed = phoneNumber.trim();
    return trimmed.length >= 6 ? `${trimmed.slice(0, 3)}***${trimmed.slice(-3)}` : "***";
  }
  return "—";
}

export const mapCycleDetailsToUI = (
  data: any,
  withdrawalsByUser?: Map<string, bigint>
): CycleDetails => {
  if (!data) {
    return {
      id: "",
      name: "",
      status: "pending",
      totalCapitalInvested: 0n,
      totalSharesSold: 0,
      numberOfInvestors: 0,
      ventureCount: 0,
      profitRealized: 0n,
      investorPool: 0n,
      organizationalShare: 0n,
      startDate: null,
      endDate: null,
      createdAt: "",
      investors: [],
      ventures: [],
    };
  }

  // Calculate total capital invested across all investments
  const totalCapitalInvested = BigInt(
    data.investments?.reduce(
      (sum: bigint, inv: any) => sum + toKoboBigInt(inv.amountInvestedKobo),
      0n
    ) || 0n
  );

  // Map investors preserving integer Kobo amounts
  const investors = (data.investments || []).map((inv: any) => {
    const user = inv.user || {};
    const userId = String(inv.userId || user.id || "");
    const totalInvested = toKoboBigInt(inv.amountInvestedKobo);
    const sharesAllocated = toKoboBigInt(inv.sharesAllocated);
    const profitEarned = toKoboBigInt(inv.profitEarnedKobo);
    const amountWithProfit = totalInvested + profitEarned;
    const withdraw = (userId && withdrawalsByUser?.get(userId)) || 0n;
    const newCapital =
      amountWithProfit > withdraw ? amountWithProfit - withdraw : 0n;

    // Calculate share percentage against total capital in basis points, then convert to percentage
    const sharePercentage =
      totalCapitalInvested > 0n
        ? Number((totalInvested * 10000n) / totalCapitalInvested) / 100
        : 0;

    return {
      id: inv.id,
      userId,
      memberName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Unknown",
      contact: user.contact || maskContactFallback(user.email, user.phoneNumber),
      role: user.role || "MEMBER",
      shares: Number(sharesAllocated),
      amountInvested: totalInvested, // Preserved integer Kobo BigInt
      sharePercentage,
      profitEarned, // Preserved integer Kobo BigInt
      amountWithProfit,
      withdraw,
      newCapital,
    };
  });

  // Map ventures preserving integer Kobo amounts
  const ventures = (data.businessVentures || []).map((v: any) => ({
    id: v.id,
    managedBy: v.managedBy
      ? `${v.managedBy.firstName || ""} ${v.managedBy.lastName || ""}`.trim()
      : "Unknown",
    ventureName: v.companyName || v.ventureName || "Unnamed Venture",
    businessDescription: v.businessDescription || null,
    allocatedAmount: toKoboBigInt(v.allocatedAmountKobo),
    profitRealized: toKoboBigInt(v.profitRealizedKobo),
    agreementReceiptUrl: v.agreementReceiptUrl || null,
  }));

  return {
    id: data.id,
    name: data.cycleName,
    status: mapStatus(data.status),
    rawStatus: data.status,
    profitDistributionStatus: data.profitDistributionStatus,

    // Core metrics (All monetary metrics preserved in integer Kobo)
    totalCapitalInvested,
    totalSharesSold:
      data.investments?.reduce(
        (sum: number, inv: any) => sum + Number(inv.sharesAllocated || 0),
        0
      ) || 0,
    numberOfInvestors: data.investments?.length || 0,
    ventureCount: data.businessVentures?.length || 0,

    // Profit breakdown in integer Kobo BigInt
    profitRealized: toKoboBigInt(data.totalProfitRealizedKobo),
    investorPool: toKoboBigInt(data.investorProfitPoolKobo),
    organizationalShare: toKoboBigInt(data.orgProfitShareKobo),

    // Dates
    startDate: data.activeStartsAt || data.startDate || null,
    endDate: data.activeEndsAt || data.endDate || null,
    createdAt: data.createdAt,

    // Relations
    investors,
    ventures,
  };
};
