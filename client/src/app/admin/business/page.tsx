"use client"

import { useMemo, useState } from "react"
import HeaderBox from "@/components/common/HeaderBox"
import BusinessStatsCards from "@/components/admin/business/businessStats"
import AddAllocationModal from "@/components/admin/business/AddAllocationModal"
import { BusinessAllocationsTable } from "@/components/admin/business/BusinessAllocationTable"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useListCyclesQuery } from "@/store/modules/cycle/cycleApi"
import { useGetVenturesByCycleQuery } from "@/store/modules/venture/ventureApi"
import { useListUsersQuery } from "@/store/modules/user/userApi"
import { AlertCircle, TrendingUp } from "lucide-react"
import type { Cycle } from "@/store/modules/cycle/cycle.types"

const BusinessManagementPage = () => {
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null)
  const { data: cyclesData, isLoading: cyclesLoading } = useListCyclesQuery({ limit: 50 })
  const { data: committeeData, isLoading: committeeLoading } = useListUsersQuery({
    role: "COMMITTEE,ADMIN",
    status: "ACTIVE",
    limit: 100,
  })

  const allCycles = useMemo<Cycle[]>(() => {
    const raw = cyclesData?.data?.cycles ?? cyclesData?.data?.data ?? []
    return Array.isArray(raw) ? raw : []
  }, [cyclesData])

  // Prefer first ACTIVE cycle by default, falling back to first available cycle
  const defaultCycle = useMemo(() => {
    return allCycles.find((c) => c.status === "ACTIVE") ?? allCycles[0] ?? null
  }, [allCycles])

  const cycleId = selectedCycleId || defaultCycle?.id || null
  const activeCycleId = useMemo(() => {
    const selected = allCycles.find((c) => c.id === cycleId)
    if (selected?.status === "ACTIVE") return selected.id
    return allCycles.find((c) => c.status === "ACTIVE")?.id
  }, [allCycles, cycleId])

  const { data: venturesData, isLoading: venturesLoading, error: venturesError } = useGetVenturesByCycleQuery(
    cycleId || "",
    { skip: !cycleId }
  )

  const ventures = venturesData?.data?.ventures || []

  const committeeMembers = useMemo(() => {
    return (committeeData?.data ?? []).map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      role: u.role,
    }))
  }, [committeeData])

  // Calculate statistics
  const stats = useMemo(() => {
    const summary = venturesData?.data?.summary
    return {
      totalCapital: ventures.reduce((sum, v) => sum + Number(v.allocatedAmountKobo), 0),
      totalProfit: ventures.reduce((sum, v) => sum + Number(v.profitRealizedKobo), 0),
      expectedProfit: ventures.reduce((sum, v) => sum + Number(v.expectedProfitKobo), 0),
      ventureCount: ventures.length,
      availableCapital: summary?.availableCapitalKobo != null ? Number(summary.availableCapitalKobo) : undefined,
      totalRaised: summary?.totalRaisedKobo != null ? Number(summary.totalRaisedKobo) : undefined,
    }
  }, [ventures, venturesData])

  const isLoading = cyclesLoading || venturesLoading

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <HeaderBox
          title="Business Venture Management"
          subtext="Track capital allocations and investment returns across all cycles"
        />
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
          {allCycles.length > 0 && (
            <Select
              value={cycleId ?? ""}
              onValueChange={(value) => setSelectedCycleId(value)}
              disabled={cyclesLoading}
            >
              <SelectTrigger className="w-full sm:w-[220px]" aria-label="Select investment cycle">
                <SelectValue placeholder="Select cycle" />
              </SelectTrigger>
              <SelectContent>
                {allCycles.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.cycleName} ({c.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <AddAllocationModal
            committeeMembers={committeeMembers}
            isLoadingManagers={committeeLoading}
            defaultCycleId={activeCycleId}
            onSuccess={() => {
              // Refetch will happen automatically via cache invalidation
            }}
          />
        </div>
      </div>

      {/* Stats Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : (
        <BusinessStatsCards
          totalCapital={stats.totalCapital}
          totalProfit={stats.totalProfit}
          expectedProfit={stats.expectedProfit}
          ventureCount={stats.ventureCount}
          availableCapital={stats.availableCapital}
          totalRaised={stats.totalRaised}
        />
      )}

      {/* Ventures Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : venturesError ? (
            <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
              <div className="bg-destructive/10 p-3 rounded-full">
                <AlertCircle className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <p className="font-semibold text-destructive">Failed to load ventures</p>
                <p className="text-sm text-muted-foreground">Please try again or contact support</p>
              </div>
            </div>
          ) : ventures.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
              <div className="bg-primary/10 p-3 rounded-full">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-semibold">No ventures yet</p>
                <p className="text-sm text-muted-foreground">
                  Create a new venture to get started
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <BusinessAllocationsTable data={ventures} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default BusinessManagementPage