"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Venture, VentureStatus } from "@/store/modules/venture/venture.types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"
import { FileText, ExternalLink, Upload } from "lucide-react"

interface CreateColumnsOptions {
  onUploadReceipt?: (venture: Venture) => void
}

export function createColumns(
  options?: CreateColumnsOptions
): ColumnDef<Venture>[] {
  const onUploadReceipt = options?.onUploadReceipt

  return [
    {
      accessorKey: "companyName",
      header: "Company / What They Sell",
      cell: ({ row }) => (
        <div className="min-w-[170px] max-w-[260px]">
          <div className="font-medium text-sm sm:text-base">
            {row.getValue("companyName")}
          </div>
          {row.original.businessDescription && (
            <div
              className="text-xs text-muted-foreground line-clamp-1 mt-0.5"
              title={row.original.businessDescription}
            >
              {row.original.businessDescription}
            </div>
          )}
          <div className="text-xs text-muted-foreground sm:hidden mt-1">
            {row.original.managedBy
              ? `${row.original.managedBy.firstName} ${row.original.managedBy.lastName}`
              : "—"}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "managedBy",
      header: "Managed By",
      cell: ({ row }) => {
        const manager = row.original.managedBy
        return (
          <div className="text-sm hidden sm:table-cell min-w-[140px]">
            {manager ? `${manager.firstName} ${manager.lastName}` : "—"}
          </div>
        )
      },
    },
    {
      accessorKey: "cycle",
      header: "Investment Cycle",
      cell: ({ row }) => {
        const cycle = row.original.cycle
        return (
          <div className="text-sm text-muted-foreground hidden lg:table-cell min-w-[140px]">
            {cycle?.cycleName ?? "—"}
          </div>
        )
      },
    },
    {
      accessorKey: "allocatedAmountKobo",
      header: "Allocated",
      cell: ({ row }) => {
        const amount = Number(row.getValue("allocatedAmountKobo"))
        return (
          <div className="min-w-[100px]">
            <div className="font-medium text-sm text-primary">
              {formatCurrency(amount)}
            </div>
            <div className="text-xs text-muted-foreground lg:hidden mt-1">
              Realized: {formatCurrency(Number(row.original.profitRealizedKobo))}
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: "expectedProfitKobo",
      header: "Expected Profit",
      cell: ({ row }) => {
        const profit = Number(row.getValue("expectedProfitKobo"))
        return (
          <div className="font-medium text-sm text-primary hidden lg:table-cell min-w-[100px]">
            {profit === 0 ? "-" : formatCurrency(profit)}
          </div>
        )
      },
    },
    {
      accessorKey: "profitRealizedKobo",
      header: "Realized Profit",
      cell: ({ row }) => {
        const profit = Number(row.getValue("profitRealizedKobo"))
        return (
          <div className="font-medium text-sm text-primary hidden lg:table-cell min-w-[100px]">
            {profit === 0 ? "-" : formatCurrency(profit)}
          </div>
        )
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.getValue("status") as VentureStatus
        const statusConfig: Record<
          VentureStatus,
          { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
        > = {
          FUNDED: { label: "Funded", variant: "secondary" },
          OPERATING: { label: "Operating", variant: "default" },
          LIQUIDATED: { label: "Liquidated", variant: "outline" },
        }
        const config = statusConfig[status] || {
          label: status,
          variant: "secondary" as const,
        }
        return <Badge variant={config.variant}>{config.label}</Badge>
      },
    },
    {
      accessorKey: "agreementReceiptUrl",
      header: "Agreement Receipt",
      cell: ({ row }) => {
        const venture = row.original
        const receiptUrl = venture.agreementReceiptUrl

        if (!receiptUrl) {
          if (onUploadReceipt) {
            return (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 text-xs"
                onClick={() => onUploadReceipt(venture)}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload
              </Button>
            )
          }
          return (
            <Badge variant="outline" className="text-muted-foreground font-normal text-xs">
              No receipt
            </Badge>
          )
        }

        return (
          <div className="flex items-center gap-2">
            <a
              href={receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium"
            >
              <FileText className="h-3.5 w-3.5" />
              View
              <ExternalLink className="h-3 w-3" />
            </a>
            {onUploadReceipt && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => onUploadReceipt(venture)}
              >
                Replace
              </Button>
            )}
          </div>
        )
      },
    },
  ]
}

export const columns = createColumns()
