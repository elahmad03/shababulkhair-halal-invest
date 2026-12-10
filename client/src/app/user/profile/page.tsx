// app/user/profile/page.tsx
"use client";

import Link from "next/link";
import {
  BadgeCheck,
  CalendarDays,
  IdCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
  Wallet as WalletIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  useGetMeQuery,
  useGetMyPreferencesQuery,
  useUpdateMyPreferencesMutation,
} from "@/store/modules/user/userApi";
import { useGetMyKycQuery } from "@/store/modules/kyc/kycApi";
import { useGetMyWalletQuery } from "@/store/modules/wallet/walletApi";
import { useGetMemberInvestmentHistoryQuery } from "@/store/modules/cycle/cycleApi";
import { useGetMemberLedgerQuery } from "@/store/modules/ledger/ledgerApi";
import { PreferencesSettingsCard } from "@/components/user/profile/PreferencesSettingsCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatCurrency } from "@/lib/utils";

// ---- formatting helpers --------------------------------------------------

function initials(first?: string, last?: string) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?";
}

function titleCase(value?: string | null) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function formatKobo(kobo: string | number | bigint | null | undefined) {
  if (kobo == null) return "—";
  try {
    return formatCurrency(typeof kobo === "number" ? BigInt(Math.trunc(kobo)) : kobo);
  } catch {
    return "—";
  }
}

function formatDate(
  iso?: string | null,
  opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }
) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", opts).format(d);
}

function statusTone(kind: "kyc" | "investment" | "transaction", value?: string) {
  const v = (value ?? "").toUpperCase();
  const success = "border-transparent bg-primary/10 text-primary";
  const warning = "border-transparent bg-secondary text-secondary-foreground";
  const danger = "border-transparent bg-destructive/10 text-destructive";
  const neutral = "border-transparent bg-muted text-muted-foreground";

  if (kind === "kyc") {
    if (["APPROVED", "VERIFIED"].includes(v)) return success;
    if (["PENDING", "PENDING_REVIEW", "SUBMITTED", "IN_REVIEW"].includes(v)) return warning;
    if (v === "REJECTED") return danger;
  }
  if (kind === "investment" || kind === "transaction") {
    if (["ACTIVE", "CONFIRMED", "COMPLETED", "SUCCESS"].includes(v)) return success;
    if (["PENDING", "PROCESSING", "OPEN_FOR_INVESTMENT", "CLOSING"].includes(v)) return warning;
    if (["FAILED", "REJECTED", "CANCELLED"].includes(v)) return danger;
  }
  return neutral;
}

// ---- small building blocks -----------------------------------------------

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-0.5 py-3">
      <span className="text-base font-semibold tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-muted">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value || "Not provided"}</p>
      </div>
    </div>
  );
}

function DocumentThumb({ label, src }: { label: string; src?: string | null }) {
  if (!src) {
    return (
      <div className="flex aspect-[3/2] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/40 text-xs text-muted-foreground">
        <IdCard className="h-4 w-4" />
        {label} not on file
      </div>
    );
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col gap-1.5"
      aria-label={`Open ${label} in full size`}
    >
      <div className="aspect-[3/2] overflow-hidden rounded-lg border border-border bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={label}
          className="h-full w-full object-cover transition group-hover:opacity-90"
        />
      </div>
      <span className="text-xs text-muted-foreground group-hover:text-foreground">{label}</span>
    </a>
  );
}

// ---- page -----------------------------------------------------------------

export default function ProfilePage() {
  const { data: user, isLoading, isError } = useGetMeQuery();

  const { data: kycResponse } = useGetMyKycQuery(undefined, { skip: !user });
  const { data: walletResponse } = useGetMyWalletQuery(undefined, { skip: !user });
  const { data: historyResponse, isLoading: investmentsLoading } =
    useGetMemberInvestmentHistoryQuery(undefined, { skip: !user });
  const { data: ledgerResponse, isLoading: transactionsLoading } =
    useGetMemberLedgerQuery({ page: 1, limit: 10 }, { skip: !user });
  const {
    data: preferences,
    isLoading: preferencesLoading,
    isError: preferencesError,
    refetch: refetchPreferences,
  } = useGetMyPreferencesQuery(undefined, { skip: !user });
  const [updatePreferences, { isLoading: isUpdatingPreferences }] =
    useUpdateMyPreferencesMutation();

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 p-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="-mt-14 h-24 w-24 rounded-full ring-4 ring-background" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
    );
  }

  if (isError || !user) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-1 p-10 text-center">
        <p className="font-medium">We couldn&apos;t load your profile</p>
        <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
      </div>
    );
  }

  const myKyc = kycResponse?.data;
  const kycStatus = myKyc?.kycStatus ?? user.kyc?.status ?? "NOT_SUBMITTED";
  const isVerified = ["APPROVED", "VERIFIED"].includes(kycStatus.toUpperCase());
  const canSubmitKyc = ["NOT_SUBMITTED", "REJECTED"].includes(kycStatus.toUpperCase());

  const fullName = `${user.firstName} ${user.lastName}`;
  const city = myKyc?.city ?? user.kyc?.city;
  const stateRegion = myKyc?.stateRegion ?? user.kyc?.stateRegion;
  const streetAddress = myKyc?.streetAddress ?? user.kyc?.streetAddress;
  const countryCode = myKyc?.countryCode ?? user.kyc?.countryCode;
  const dateOfBirth = myKyc?.dateOfBirth ?? user.kyc?.dateOfBirth;
  const governmentIdType = myKyc?.governmentIdType ?? user.kyc?.governmentIdType;
  const nextOfKinName = myKyc?.nextOfKinName ?? user.kyc?.nextOfKinName;
  const nextOfKinRelationship = myKyc?.nextOfKinRelationship ?? user.kyc?.nextOfKinRelationship;
  const nextOfKinPhone = myKyc?.nextOfKinPhone ?? user.kyc?.nextOfKinPhone;
  const verifiedAt = myKyc?.reviewedAt ?? user.kyc?.verificationDate;

  const location = [city, stateRegion].filter(Boolean).join(", ");
  const avatarSrc = myKyc?.avatarUrl ?? user.kyc?.avatarUrl ?? user.avatarUrl ?? undefined;
  const idFrontSrc = myKyc?.idCardFrontUrl ?? user.kyc?.idCardFrontUrl;
  const idBackSrc = myKyc?.idCardBackUrl ?? user.kyc?.idCardBackUrl;

  const walletBalanceKobo = walletResponse?.data?.balanceKobo ?? user.wallet?.balance ?? 0;
  const lockedBalanceKobo = walletResponse?.data?.lockedBalanceKobo ?? "0";
  const activeCycleLockedKobo =
    walletResponse?.data?.activeCycleLockedKobo ?? lockedBalanceKobo;
  const pendingWithdrawalKobo = walletResponse?.data?.pendingWithdrawalKobo ?? "0";
  const investments = historyResponse?.data ?? [];
  const transactions = ledgerResponse?.data?.data ?? [];
  const ledgerTotal = ledgerResponse?.data?.meta?.total ?? user._count?.ledgerEntries ?? 0;

  const handleToggleAutoReinvest = async (nextValue: boolean) => {
    try {
      await updatePreferences({ autoReinvest: nextValue }).unwrap();
      toast.success(
        nextValue
          ? "Auto-invest enabled — available wallet balance will roll into the next open cycle."
          : "Auto-invest disabled — funds will remain in your wallet after each cycle."
      );
    } catch (err: unknown) {
      const message =
        err &&
        typeof err === "object" &&
        "data" in err &&
        err.data &&
        typeof err.data === "object" &&
        "message" in err.data
          ? String((err.data as { message: unknown }).message)
          : "Could not update preference. Please try again.";
      toast.error("Update failed", { description: message });
    }
  };

  return (
    <div className="mx-auto max-w-2xl bg-background pb-10 text-foreground">
      {/* ---- Identity header ---- */}
      <div className="relative">
        <div className="h-28 rounded-b-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-transparent sm:h-32" />

        <div className="-mt-12 flex flex-col items-center px-4 sm:-mt-14">
          <div className="relative">
            <Avatar className="h-24 w-24 ring-4 ring-background sm:h-28 sm:w-28">
              <AvatarImage src={avatarSrc} alt={fullName} />
              <AvatarFallback className="text-xl font-semibold">
                {initials(user.firstName, user.lastName)}
              </AvatarFallback>
            </Avatar>
            {isVerified && (
              <span className="absolute bottom-1 right-1 rounded-full bg-background p-0.5">
                <BadgeCheck className="h-6 w-6 text-primary" />
              </span>
            )}
          </div>

          <h1 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">{fullName}</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              {titleCase(user.role)}
            </span>
            {location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {location}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              Joined {formatDate(user.createdAt, { month: "long", year: "numeric" })}
            </span>
          </div>
        </div>
      </div>

      {/* ---- Quiet stat strip ---- */}
      <div className="mx-4 mt-6 grid grid-cols-3 divide-x divide-border rounded-xl border border-border">
        <Stat label="Wallet" value={formatKobo(walletBalanceKobo)} />
        <Stat label="Investments" value={investments.length || (user._count?.investments ?? 0)} />
        <Stat label="Ledger entries" value={ledgerTotal} />
      </div>

      {/* ---- Sections ---- */}
      <div className="mt-6 px-4">
        <Tabs defaultValue="overview">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="wallet">Wallet</TabsTrigger>
            <TabsTrigger value="investments">Investments</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="flex flex-col gap-4">
            <Card className="rounded-xl">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm text-muted-foreground">Contact</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                <InfoRow icon={Mail} label="Email" value={user.email} />
                <InfoRow icon={Phone} label="Phone" value={user.phoneNumber} />
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-1">
                <CardTitle className="text-sm text-muted-foreground">Verification</CardTitle>
                <Badge className={cn(statusTone("kyc", kycStatus))}>{titleCase(kycStatus)}</Badge>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                <InfoRow
                  icon={IdCard}
                  label="Government ID"
                  value={titleCase(governmentIdType)}
                />
                <InfoRow
                  icon={CalendarDays}
                  label="Date of birth"
                  value={formatDate(dateOfBirth)}
                />
                {isVerified && (
                  <InfoRow
                    icon={BadgeCheck}
                    label="Verified on"
                    value={formatDate(verifiedAt)}
                  />
                )}
              </CardContent>

              {canSubmitKyc && (
                <CardContent className="border-t border-border pt-4">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/user/onboarding/kyc">
                      {kycStatus === "REJECTED" ? "Resubmit KYC documents" : "Complete KYC verification"}
                    </Link>
                  </Button>
                </CardContent>
              )}

              {(idFrontSrc || idBackSrc) && (
                <CardContent className="grid grid-cols-2 gap-3 border-t border-border pt-4">
                  <DocumentThumb label="ID front" src={idFrontSrc} />
                  <DocumentThumb label="ID back" src={idBackSrc} />
                </CardContent>
              )}
            </Card>

            <Card className="rounded-xl">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm text-muted-foreground">Address</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">
                  {[streetAddress, city, stateRegion, countryCode]
                    .filter(Boolean)
                    .join(", ") || "Not provided"}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm text-muted-foreground">Next of kin</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                <InfoRow icon={Users} label="Name" value={nextOfKinName} />
                <InfoRow
                  icon={Users}
                  label="Relationship"
                  value={titleCase(nextOfKinRelationship)}
                />
                <InfoRow icon={Phone} label="Phone" value={nextOfKinPhone} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Wallet */}
          <TabsContent value="wallet" className="flex flex-col gap-4">
            <Card className="rounded-xl">
              <CardContent className="flex items-center justify-between pt-6">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Available balance</p>
                  <p className="text-2xl font-semibold tabular-nums">
                    {formatKobo(walletBalanceKobo)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    In active cycles: <span className="font-mono">{formatKobo(activeCycleLockedKobo)}</span>
                  </p>
                  {BigInt(pendingWithdrawalKobo || "0") > 0n && (
                    <p className="text-xs text-muted-foreground">
                      Pending withdrawal: <span className="font-mono">{formatKobo(pendingWithdrawalKobo)}</span>
                    </p>
                  )}
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <WalletIcon className="h-5 w-5 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm text-muted-foreground">Recent transactions</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {transactionsLoading ? (
                  <Skeleton className="my-2 h-14 w-full rounded-lg" />
                ) : transactions.length > 0 ? (
                  transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {tx.narration || titleCase(tx.transactionType)}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                      </div>
                      <div className="flex flex-none flex-col items-end gap-1">
                        <p className="font-mono text-sm tabular-nums">{formatKobo(tx.amountKobo)}</p>
                        <Badge className={cn(statusTone("transaction", tx.transactionStatus))}>
                          {titleCase(tx.transactionStatus)}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">No transactions yet.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Investments */}
          <TabsContent value="investments" className="flex flex-col gap-3">
            {investmentsLoading ? (
              <Skeleton className="h-20 w-full rounded-xl" />
            ) : investments.length > 0 ? (
              investments.map((inv) => (
                <Card key={inv.id} className="rounded-xl">
                  <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-base">
                        {inv.cycle?.cycleName ?? "Investment Cycle"}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        Profit earned: <span className="font-mono">{formatKobo(inv.profitEarnedKobo)}</span>
                      </p>
                    </div>
                    <Badge className={cn(statusTone("investment", inv.cycle?.status))}>
                      {titleCase(inv.cycle?.status)}
                    </Badge>
                  </CardHeader>
                  <CardContent className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Invested</p>
                      <p className="font-mono">{formatKobo(inv.amountInvestedKobo)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Shares</p>
                      <p className="font-mono">{inv.sharesAllocated}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Date</p>
                      <p className="font-mono">{formatDate(inv.createdAt)}</p>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No investments yet. Once you back a cycle, it will show up here.
              </p>
            )}
          </TabsContent>

          {/* Settings */}
          <TabsContent value="settings" className="flex flex-col gap-4">
            <PreferencesSettingsCard
              autoReinvest={preferences?.autoReinvest ?? false}
              isLoading={preferencesLoading}
              isError={preferencesError}
              isSaving={isUpdatingPreferences}
              onToggle={handleToggleAutoReinvest}
              onRetry={() => refetchPreferences()}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
