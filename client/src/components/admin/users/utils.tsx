// components/admin/users/utils.ts

import { formatCurrency } from "@/lib/utils";

export function initials(first?: string, last?: string) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?";
}

export function titleCase(value?: string) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => w[0]?.toUpperCase() + w.slice(1))
    .join(" ");
}

export function money(amount: number | bigint | string | null | undefined) {
  if (amount == null) return "—";
  if (typeof amount === "number" && Number.isNaN(amount)) return "—";
  return formatCurrency(amount);
}

export function formatDate(
  iso?: string,
  opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }
) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", opts).format(d);
}

export type Tone = "success" | "warning" | "danger" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success: "border-transparent bg-primary/10 text-primary",
  warning: "border-transparent bg-secondary text-secondary-foreground",
  danger: "border-transparent bg-destructive/10 text-destructive",
  neutral: "border-transparent bg-muted text-muted-foreground",
};

export function toneClass(tone: Tone) {
  return TONE_CLASS[tone];
}

export function accountTone(status?: string): Tone {
  const v = (status ?? "").toUpperCase();
  if (v === "ACTIVE") return "success";
  if (v === "SUSPENDED") return "warning";
  if (v === "BANNED") return "danger";
  return "neutral";
}

export function kycTone(status?: string): Tone {
  const v = (status ?? "").toUpperCase();
  if (["APPROVED", "VERIFIED"].includes(v)) return "success";
  if (["PENDING", "SUBMITTED", "IN_REVIEW"].includes(v)) return "warning";
  if (v === "REJECTED") return "danger";
  return "neutral";
}

export function investmentTone(status?: string): Tone {
  const v = (status ?? "").toUpperCase();
  if (["ACTIVE", "CONFIRMED", "COMPLETED", "SUCCESS"].includes(v)) return "success";
  if (["PENDING", "PROCESSING"].includes(v)) return "warning";
  if (["FAILED", "REJECTED", "CANCELLED"].includes(v)) return "danger";
  return "neutral";
}

// Cloudinary "authenticated" delivery URLs already carry a signed token and
// are viewable as-is for a window of time. This is the one seam to change
// if/when a dedicated signed-URL endpoint needs to be called instead.
export function resolveDocumentUrl(url?: string | null) {
  return url ?? undefined;
}