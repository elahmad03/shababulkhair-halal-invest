"use client";

import { useEffect, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { CycleMetrics } from "@/components/admin/cycles/details/CycleMetrics";
import { CycleTabs } from "@/components/admin/cycles/details/CycleTabs";
import { CycleStatusBadge } from "@/components/admin/cycles/CyclestatusBadge";
import { mapCycleDetailsToUI, toKoboBigInt } from "@/lib/adpater/cycleDetails.adapters";
import { useAppDispatch } from "@/store/hooks";
import { useGetCycleByIdQuery, useListCyclesQuery } from "@/store/modules/cycle/cycleApi";
import {
  useListWithdrawalsQuery,
  walletApi,
  type WithdrawalRecord,
} from "@/store/modules/wallet/walletApi";
import CycleDetailsLoading from "@/components/admin/cycles/details/CycleDetailsloading";

function getEarliestValidTime(dates: Array<string | null | undefined>): number {
  const valid = dates
    .map((d) => (d ? new Date(d).getTime() : NaN))
    .filter((t) => !Number.isNaN(t));
  return valid.length > 0 ? Math.min(...valid) : 0;
}

export default function CycleDetailsContent({
  cycleId,
}: {
  cycleId: string;
}) {
  const dispatch = useAppDispatch();
  const { data: response, isError, isLoading, error } = useGetCycleByIdQuery(cycleId);
  const { data: withdrawalsResponse } = useListWithdrawalsQuery({
    page: 1,
    limit: 100,
  });
  const { data: cyclesResponse } = useListCyclesQuery({ page: 1, limit: 100 });
  const [extraWithdrawals, setExtraWithdrawals] = useState<WithdrawalRecord[]>([]);

  useEffect(() => {
    const totalPages = withdrawalsResponse?.data?.pagination?.totalPages ?? 1;
    if (totalPages <= 1) {
      setExtraWithdrawals([]);
      return;
    }

    let cancelled = false;

    async function loadRemainingPages() {
      const pagePromises = Array.from({ length: totalPages - 1 }, (_, idx) =>
        dispatch(
          walletApi.endpoints.listWithdrawals.initiate({
            page: idx + 2,
            limit: 100,
          })
        ).unwrap()
      );

      const results = await Promise.allSettled(pagePromises);
      if (cancelled) return;

      const records: WithdrawalRecord[] = [];
      for (const res of results) {
        if (res.status === "fulfilled" && Array.isArray(res.value?.data?.data)) {
          records.push(...res.value.data.data);
        }
      }
      setExtraWithdrawals(records);
    }

    loadRemainingPages();
    return () => {
      cancelled = true;
    };
  }, [dispatch, withdrawalsResponse?.data?.pagination?.totalPages]);

  const rawCycle = response?.data;

  const allWithdrawals = useMemo(() => {
    const firstPage = withdrawalsResponse?.data?.data ?? [];
    if (extraWithdrawals.length === 0) return firstPage;

    const seen = new Set<string>();
    const merged: WithdrawalRecord[] = [];
    for (const item of [...firstPage, ...extraWithdrawals]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [withdrawalsResponse?.data?.data, extraWithdrawals]);

  const withdrawalsByUser = useMemo(() => {
    const map = new Map<string, bigint>();
    if (!rawCycle) return map;

    const isSettlingOrSettled =
      rawCycle.status === "CLOSING" ||
      rawCycle.status === "COMPLETED" ||
      rawCycle.profitDistributionStatus === "COMPLETED";

    if (!isSettlingOrSettled) {
      return map;
    }

    const investments = (rawCycle as any).investments as
      | Array<{
          userId?: string;
          profitEarnedKobo?: string | number;
          user?: { id?: string };
        }>
      | undefined;

    if (!Array.isArray(investments) || allWithdrawals.length === 0) {
      return map;
    }

    const profitByUser = new Map<string, bigint>();
    for (const inv of investments) {
      const uid = inv.userId || inv.user?.id;
      if (uid) {
        profitByUser.set(uid, toKoboBigInt(inv.profitEarnedKobo));
      }
    }

    // Exact profit distribution timestamp from this cycle's Org Profit Share ledger entry
    const orgLedgers = (rawCycle as any).organizationalLedgers as
      | Array<{
          entryType?: string;
          source?: string;
          date?: string;
          createdAt?: string;
        }>
      | undefined;

    const profitDistLedger = Array.isArray(orgLedgers)
      ? orgLedgers.find(
          (l) =>
            l.entryType === "INCOME" &&
            (l.source ?? "").toLowerCase().includes("profit share")
        )
      : undefined;

    const distributionTimeStr =
      profitDistLedger?.createdAt || profitDistLedger?.date;
    const distributionMs = distributionTimeStr
      ? new Date(distributionTimeStr).getTime()
      : null;

    // Earliest timestamp of this cycle so manually entered future activeStartsAt
    // dates never hide legitimate withdrawals.
    const cycleFloorMs = getEarliestValidTime([
      rawCycle.createdAt,
      rawCycle.fundingOpensAt,
      rawCycle.activeStartsAt,
    ]);

    const currentRefMs =
      (distributionMs && !Number.isNaN(distributionMs) ? distributionMs : null) ??
      (rawCycle.activeEndsAt ? new Date(rawCycle.activeEndsAt).getTime() : null) ??
      (rawCycle.activeStartsAt ? new Date(rawCycle.activeStartsAt).getTime() : null) ??
      cycleFloorMs;

    // Only apply an upper cutoff if a subsequent settling/completed cycle has an
    // explicit activeEndsAt strictly after this cycle's reference timestamp.
    // Never fall back to nextCycle.createdAt, because the next cycle is often
    // created before the current cycle distributes profit.
    const rawCyclesList =
      cyclesResponse?.data?.cycles ?? cyclesResponse?.data?.data ?? [];
    const nextExplicitEndMs = Array.isArray(rawCyclesList)
      ? rawCyclesList
          .filter(
            (c) =>
              c.id !== rawCycle.id &&
              (c.status === "CLOSING" ||
                c.status === "COMPLETED" ||
                c.profitDistributionStatus === "COMPLETED") &&
              Boolean(c.activeEndsAt)
          )
          .map((c) => new Date(c.activeEndsAt as string).getTime())
          .filter((t) => !Number.isNaN(t) && t > currentRefMs)
          .sort((a, b) => a - b)[0] ?? null
      : null;

    for (const w of allWithdrawals) {
      if (w.status === "REJECTED") continue;
      if (!profitByUser.has(w.userId)) continue;

      const reqMs = new Date(w.requestedAt).getTime();
      const userProfitKobo = profitByUser.get(w.userId) ?? 0n;
      const amountKobo = toKoboBigInt(w.amountKobo);

      if (w.disbursementType === "PROFIT_ONLY") {
        if (rawCycle.profitDistributionStatus !== "COMPLETED") continue;

        if (!Number.isNaN(reqMs)) {
          const minProfitMs =
            distributionMs != null && !Number.isNaN(distributionMs)
              ? distributionMs - 5 * 60 * 1000
              : cycleFloorMs;
          if (reqMs < minProfitMs) continue;

          const isExactProfitMatch =
            userProfitKobo > 0n && amountKobo === userProfitKobo;
          if (
            nextExplicitEndMs !== null &&
            reqMs >= nextExplicitEndMs &&
            !isExactProfitMatch
          ) {
            continue;
          }
        }
      } else {
        if (!Number.isNaN(reqMs)) {
          if (reqMs < cycleFloorMs) continue;
          if (nextExplicitEndMs !== null && reqMs >= nextExplicitEndMs) continue;
        }
      }

      const prev = map.get(w.userId) ?? 0n;
      map.set(w.userId, prev + amountKobo);
    }

    return map;
  }, [rawCycle, allWithdrawals, cyclesResponse]);

  // Handle loading state
  if (isLoading) {
    return <CycleDetailsLoading />;
  }

  // Handle error state
  if (isError) {
    const errorMessage =
      error &&
      typeof error === "object" &&
      "data" in error &&
      typeof error.data === "object" &&
      error.data !== null &&
      "message" in error.data
        ? (error.data as { message: string }).message
        : "Failed to load cycle details. Please try again.";

    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{errorMessage}</AlertDescription>
      </Alert>
    );
  }

  if (!rawCycle) {
    notFound();
  }

  // Transform server data to UI format
  const cycleDetails = mapCycleDetailsToUI(rawCycle as any, withdrawalsByUser);

  return (
    <>
      {/* Title + Status */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">
            {cycleDetails.name}
          </h2>
        </div>

        <CycleStatusBadge status={cycleDetails.rawStatus || cycleDetails.status} />
      </div>

      {/* Metrics */}
      <CycleMetrics cycleData={cycleDetails} />

      {/* Tabs */}
      <CycleTabs cycleData={cycleDetails} />
    </>
  );
}
