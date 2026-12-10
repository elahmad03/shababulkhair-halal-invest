"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Plus, Loader2, AlertCircle, Wallet } from "lucide-react"
import { toast } from "sonner"
import {
  useCreateVentureMutation,
  useGetVenturesByCycleQuery,
} from "@/store/modules/venture/ventureApi"
import { useListCyclesQuery } from "@/store/modules/cycle/cycleApi"
import { formatCurrency } from "@/lib/utils"

interface CommitteeMember {
  id: string
  firstName: string
  lastName: string
  email: string
  role?: string
}

interface AddAllocationModalProps {
  committeeMembers: CommitteeMember[]
  isLoadingManagers?: boolean
  defaultCycleId?: string
  onSuccess?: () => void
}

const AddAllocationModal = ({
  committeeMembers,
  isLoadingManagers = false,
  defaultCycleId,
  onSuccess,
}: AddAllocationModalProps) => {
  const [open, setOpen] = useState(false)
  const [formData, setFormData] = useState({
    cycleId: defaultCycleId ?? "",
    companyName: "",
    businessDescription: "",
    managedById: "",
    allocatedAmount: "",
    expectedProfit: "",
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  
  const { data: cyclesData, isLoading: cyclesLoading } = useListCyclesQuery({ limit: 50 })
  const {
    data: cycleVenturesData,
    isFetching: isLoadingCycleCapital,
  } = useGetVenturesByCycleQuery(formData.cycleId, {
    skip: !open || !formData.cycleId,
  })
  const [createVenture, { isLoading }] = useCreateVentureMutation()

  // Filter ACTIVE cycles only
  const rawCycles = cyclesData?.data?.cycles ?? cyclesData?.data?.data ?? []
  const activeCycles = (Array.isArray(rawCycles) ? rawCycles : []).filter(
    (c: any) => c.status === "ACTIVE"
  )

  const selectedCycle = activeCycles.find((c: any) => c.id === formData.cycleId)
  const summary = cycleVenturesData?.data?.summary
  const totalRaisedKobo = BigInt(
    summary?.totalRaisedKobo ?? selectedCycle?.totalInvestedKobo ?? "0"
  )
  const alreadyAllocatedKobo = BigInt(summary?.totalAllocatedKobo ?? "0")
  const availableCapitalKobo =
    summary?.availableCapitalKobo != null
      ? BigInt(summary.availableCapitalKobo)
      : totalRaisedKobo > alreadyAllocatedKobo
      ? totalRaisedKobo - alreadyAllocatedKobo
      : 0n
  const hasAvailableCapital = availableCapitalKobo > 0n

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}

    if (!formData.cycleId) errors.cycleId = "Cycle is required"
    if (!formData.companyName.trim()) {
      errors.companyName = "Company name is required"
    } else if (formData.companyName.length < 2) {
      errors.companyName = "Company name must be at least 2 characters"
    } else if (formData.companyName.length > 200) {
      errors.companyName = "Company name is too long"
    }

    if (!formData.businessDescription.trim()) {
      errors.businessDescription = "Please specify what the company sells or does"
    } else if (formData.businessDescription.trim().length < 2) {
      errors.businessDescription = "Description must be at least 2 characters"
    } else if (formData.businessDescription.trim().length > 500) {
      errors.businessDescription = "Description cannot exceed 500 characters"
    }

    if (!formData.managedById) errors.managedById = "Manager is required"

    if (!formData.allocatedAmount) {
      errors.allocatedAmount = "Allocated amount is required"
    } else {
      const amount = parseFloat(formData.allocatedAmount)
      if (isNaN(amount) || amount <= 0) {
        errors.allocatedAmount = "Amount must be a positive number"
      } else if (amount > 1_000_000_000) {
        errors.allocatedAmount = "Amount is too large"
      } else if (
        formData.cycleId &&
        !isLoadingCycleCapital &&
        BigInt(Math.round(amount * 100)) > availableCapitalKobo
      ) {
        errors.allocatedAmount = `Exceeds available capital (${formatCurrency(availableCapitalKobo)})`
      }
    }

    if (formData.expectedProfit) {
      const profit = parseFloat(formData.expectedProfit)
      if (isNaN(profit) || profit < 0) {
        errors.expectedProfit = "Profit must be a non-negative number"
      } else if (profit > 1_000_000_000) {
        errors.expectedProfit = "Amount is too large"
      }
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      toast.error("Please fix the errors in the form")
      return
    }

    try {
      await createVenture({
        cycleId: formData.cycleId,
        companyName: formData.companyName.trim(),
        businessDescription: formData.businessDescription.trim(),
        allocatedAmountNaira: parseFloat(formData.allocatedAmount),
        expectedProfitNaira: formData.expectedProfit
          ? parseFloat(formData.expectedProfit)
          : 0,
        managedById: formData.managedById,
      }).unwrap()

      toast.success("Venture created successfully", {
        description: `${formData.companyName} has been allocated`,
      })

      setOpen(false)
      resetForm()
      onSuccess?.()
    } catch (error: any) {
      const message = error?.data?.message || "Failed to create venture"
      toast.error(message)
      setFieldErrors({ submit: message })
    }
  }

  const resetForm = () => {
    setFormData({
      cycleId: defaultCycleId ?? "",
      companyName: "",
      businessDescription: "",
      managedById: "",
      allocatedAmount: "",
      expectedProfit: "",
    })
    setFieldErrors({})
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (newOpen) {
      setFormData((prev) => ({
        ...prev,
        cycleId: prev.cycleId || defaultCycleId || "",
      }))
    } else {
      resetForm()
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-md hover:shadow-lg transition-all w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          <span className="hidden sm:inline">Add New Venture</span>
          <span className="sm:hidden">Add Venture</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">Create Business Venture</DialogTitle>
          <DialogDescription className="text-sm">
            Allocate capital to a new business venture within an active cycle.
          </DialogDescription>
        </DialogHeader>

        {fieldErrors.submit && (
          <div className="flex gap-2 p-3 bg-destructive/10 rounded-lg text-destructive text-sm">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <p>{fieldErrors.submit}</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            {/* Cycle Selection */}
            <div className="grid gap-2">
              <Label htmlFor="cycleId" className="text-sm font-medium">
                Investment Cycle <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.cycleId}
                onValueChange={(value) => {
                  setFormData({ ...formData, cycleId: value })
                  setFieldErrors({ ...fieldErrors, cycleId: "" })
                }}
                disabled={cyclesLoading || isLoading}
              >
                <SelectTrigger
                  id="cycleId"
                  className={fieldErrors.cycleId ? "border-destructive" : ""}
                >
                  <SelectValue placeholder="Select active cycle" />
                </SelectTrigger>
                <SelectContent>
                  {activeCycles.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground">
                      No active cycles available
                    </div>
                  ) : (
                    activeCycles.map((cycle) => (
                      <SelectItem key={cycle.id} value={cycle.id}>
                        {cycle.cycleName || cycle.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {fieldErrors.cycleId && (
                <p className="text-xs text-destructive">{fieldErrors.cycleId}</p>
              )}
            </div>

            {/* Company Name */}
            <div className="grid gap-2">
              <Label htmlFor="companyName" className="text-sm font-medium">
                Company Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="companyName"
                placeholder="e.g., Al-Noor Trading Ltd"
                value={formData.companyName}
                onChange={(e) => {
                  setFormData({ ...formData, companyName: e.target.value })
                  setFieldErrors({ ...fieldErrors, companyName: "" })
                }}
                disabled={isLoading}
                className={fieldErrors.companyName ? "border-destructive" : ""}
              />
              {fieldErrors.companyName && (
                <p className="text-xs text-destructive">{fieldErrors.companyName}</p>
              )}
            </div>

            {/* Business Activity / What the Company Sells */}
            <div className="grid gap-2">
              <Label htmlFor="businessDescription" className="text-sm font-medium">
                What the Company Sells / Does <span className="text-destructive">*</span>
              </Label>
              <Input
                id="businessDescription"
                placeholder="e.g., Wholesale grains & rice distribution"
                value={formData.businessDescription}
                onChange={(e) => {
                  setFormData({ ...formData, businessDescription: e.target.value })
                  setFieldErrors({ ...fieldErrors, businessDescription: "" })
                }}
                disabled={isLoading}
                className={fieldErrors.businessDescription ? "border-destructive" : ""}
              />
              {fieldErrors.businessDescription && (
                <p className="text-xs text-destructive">{fieldErrors.businessDescription}</p>
              )}
            </div>

            {/* Manager Selection */}
            <div className="grid gap-2">
              <Label htmlFor="managedById" className="text-sm font-medium">
                Venture Manager <span className="text-destructive">*</span>
              </Label>
                <Select
                value={formData.managedById}
                onValueChange={(value) => {
                  setFormData({ ...formData, managedById: value })
                  setFieldErrors({ ...fieldErrors, managedById: "" })
                }}
                disabled={isLoading || isLoadingManagers}
              >
                <SelectTrigger
                  id="managedById"
                  className={fieldErrors.managedById ? "border-destructive" : ""}
                >
                  <SelectValue
                    placeholder={
                      isLoadingManagers
                        ? "Loading managers..."
                        : "Select committee or admin manager"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {isLoadingManagers ? (
                    <div className="p-2 text-sm text-muted-foreground">
                      Loading managers...
                    </div>
                  ) : committeeMembers.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground">
                      No active committee or admin users found
                    </div>
                  ) : (
                    committeeMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.firstName} {member.lastName} ({member.email})
                        {member.role === "ADMIN" ? " · Admin" : ""}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {fieldErrors.managedById && (
                <p className="text-xs text-destructive">{fieldErrors.managedById}</p>
              )}
            </div>

            {/* Available Cycle Capital Summary */}
            {formData.cycleId && (
              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                    <Wallet className="h-3.5 w-3.5" />
                    Cycle Capital Pool
                  </span>
                  {isLoadingCycleCapital ? (
                    <span className="text-muted-foreground">Calculating...</span>
                  ) : (
                    <span
                      className={
                        hasAvailableCapital
                          ? "font-semibold text-primary"
                          : "font-semibold text-destructive"
                      }
                    >
                      Available: {formatCurrency(availableCapitalKobo)}
                    </span>
                  )}
                </div>
                {!isLoadingCycleCapital && (
                  <div className="grid grid-cols-2 gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
                    <div>
                      Raised:{" "}
                      <span className="font-mono text-foreground">
                        {formatCurrency(totalRaisedKobo)}
                      </span>
                    </div>
                    <div className="text-right">
                      Allocated:{" "}
                      <span className="font-mono text-foreground">
                        {formatCurrency(alreadyAllocatedKobo)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Allocated Amount */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="allocatedAmount" className="text-sm font-medium">
                  Allocated Amount (₦) <span className="text-destructive">*</span>
                </Label>
                {formData.cycleId && !isLoadingCycleCapital && hasAvailableCapital && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs text-primary"
                    disabled={isLoading}
                    onClick={() => {
                      const maxNaira = (Number(availableCapitalKobo) / 100).toFixed(2)
                      setFormData({
                        ...formData,
                        allocatedAmount: maxNaira.endsWith(".00")
                          ? maxNaira.slice(0, -3)
                          : maxNaira,
                      })
                      setFieldErrors({ ...fieldErrors, allocatedAmount: "" })
                    }}
                  >
                    Use Max ({formatCurrency(availableCapitalKobo)})
                  </Button>
                )}
              </div>
              <Input
                id="allocatedAmount"
                type="number"
                step="0.01"
                min="0"
                max={
                  formData.cycleId && !isLoadingCycleCapital
                    ? Number(availableCapitalKobo) / 100
                    : undefined
                }
                placeholder="0.00"
                value={formData.allocatedAmount}
                onChange={(e) => {
                  setFormData({ ...formData, allocatedAmount: e.target.value })
                  setFieldErrors({ ...fieldErrors, allocatedAmount: "" })
                }}
                disabled={isLoading}
                className={fieldErrors.allocatedAmount ? "border-destructive" : ""}
              />
              {fieldErrors.allocatedAmount && (
                <p className="text-xs text-destructive">{fieldErrors.allocatedAmount}</p>
              )}
              {formData.cycleId && !isLoadingCycleCapital && !hasAvailableCapital && (
                <p className="text-xs text-destructive">
                  No unallocated capital remaining in this cycle. Members must invest before funds can be allocated.
                </p>
              )}
            </div>

            {/* Expected Profit */}
            <div className="grid gap-2">
              <Label htmlFor="expectedProfit" className="text-sm font-medium">
                Expected Profit (₦){" "}
                <span className="text-muted-foreground text-xs font-normal">Optional</span>
              </Label>
              <Input
                id="expectedProfit"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.expectedProfit}
                onChange={(e) => {
                  setFormData({ ...formData, expectedProfit: e.target.value })
                  setFieldErrors({ ...fieldErrors, expectedProfit: "" })
                }}
                disabled={isLoading}
                className={fieldErrors.expectedProfit ? "border-destructive" : ""}
              />
              {fieldErrors.expectedProfit && (
                <p className="text-xs text-destructive">{fieldErrors.expectedProfit}</p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isLoading}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isLoading ||
                (Boolean(formData.cycleId) && !isLoadingCycleCapital && !hasAvailableCapital)
              }
              className="bg-primary hover:bg-primary/90 text-primary-foreground w-full sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Venture
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default AddAllocationModal