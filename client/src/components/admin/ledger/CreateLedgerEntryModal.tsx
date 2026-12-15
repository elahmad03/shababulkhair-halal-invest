"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useRecordOrgEntryMutation,
  type LedgerEntryType,
} from "@/store/modules/ledger";
import type { Cycle } from "@/store/modules/cycle/cycle.types";
import { formatCurrency } from "@/lib/utils";

interface CreateLedgerEntryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultEntryType?: LedgerEntryType;
  cycles: Cycle[];
}

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function extractApiErrorMessage(err: unknown): string {
  if (typeof err === "object" && err !== null) {
    const record = err as {
      data?: { error?: unknown; message?: string };
      message?: string;
    };
    if (typeof record.data?.message === "string" && record.data.message.trim()) {
      return record.data.message;
    }
    if (typeof record.data?.error === "string" && record.data.error.trim()) {
      return record.data.error;
    }
    if (typeof record.message === "string" && record.message.trim()) {
      return record.message;
    }
  }
  return "Failed to record ledger entry. Please try again.";
}

export function CreateLedgerEntryModal({
  open,
  onOpenChange,
  defaultEntryType = "EXPENSE",
  cycles,
}: CreateLedgerEntryModalProps) {
  const [entryType, setEntryType] = useState<LedgerEntryType>(defaultEntryType);
  const [source, setSource] = useState("");
  const [amountNaira, setAmountNaira] = useState("");
  const [date, setDate] = useState(getTodayDateString);
  const [relatedCycleId, setRelatedCycleId] = useState<string>("none");
  const [formError, setFormError] = useState<string | null>(null);

  const [recordOrgEntry, { isLoading: isSubmitting }] = useRecordOrgEntryMutation();

  useEffect(() => {
    if (open) {
      setEntryType(defaultEntryType);
      setSource("");
      setAmountNaira("");
      setDate(getTodayDateString());
      setRelatedCycleId("none");
      setFormError(null);
    }
  }, [open, defaultEntryType]);

  const parsedAmount = Number(amountNaira);
  const isValidPreviewAmount =
    amountNaira.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedSource = source.trim();
    if (trimmedSource.length < 2 || trimmedSource.length > 255) {
      setFormError("Description must be between 2 and 255 characters.");
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 1_000_000_000) {
      setFormError("Enter a valid amount greater than 0 and up to ₦1,000,000,000.");
      return;
    }

    if (!date) {
      setFormError("Please select a valid date.");
      return;
    }

    const isoDate = new Date(`${date}T12:00:00.000Z`);
    if (Number.isNaN(isoDate.getTime())) {
      setFormError("Invalid date selected.");
      return;
    }

    try {
      await recordOrgEntry({
        entryType,
        source: trimmedSource,
        amountNaira: parsedAmount,
        date: isoDate.toISOString(),
        ...(relatedCycleId !== "none" ? { relatedCycleId } : {}),
      }).unwrap();

      toast.success(
        entryType === "EXPENSE"
          ? "Expense recorded in organizational ledger"
          : "Income recorded in organizational ledger"
      );
      onOpenChange(false);
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border-border bg-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            {entryType === "EXPENSE" ? "Record Organization Expense" : "Record Organization Income"}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Add an auditable entry to the organizational ledger. Running balance updates automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-foreground">Entry Type</Label>
            <RadioGroup
              value={entryType}
              onValueChange={(val) => setEntryType(val as LedgerEntryType)}
              className="grid grid-cols-2 gap-3"
            >
              <Label
                htmlFor="ledger-type-expense"
                className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors ${
                  entryType === "EXPENSE"
                    ? "border-destructive bg-destructive/10 text-destructive"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                <RadioGroupItem id="ledger-type-expense" value="EXPENSE" />
                <span>Expense</span>
              </Label>
              <Label
                htmlFor="ledger-type-income"
                className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors ${
                  entryType === "INCOME"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                <RadioGroupItem id="ledger-type-income" value="INCOME" />
                <span>Income</span>
              </Label>
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ledger-source" className="text-foreground">
              Source / Description
            </Label>
            <Input
              id="ledger-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder={
                entryType === "EXPENSE"
                  ? "e.g., Office rent, Legal & audit fees, Server hosting"
                  : "e.g., Administrative fee, Cycle management share"
              }
              maxLength={255}
              required
              autoFocus
              className="rounded-lg border-input bg-background"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ledger-amount" className="text-foreground">
                Amount (NGN)
              </Label>
              <Input
                id="ledger-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="1000000000"
                value={amountNaira}
                onChange={(e) => setAmountNaira(e.target.value)}
                placeholder="0.00"
                required
                className="rounded-lg border-input bg-background font-mono"
              />
              {isValidPreviewAmount && (
                <p className="font-mono text-xs text-muted-foreground">
                  {formatCurrency(BigInt(Math.round(parsedAmount * 100)))}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="ledger-date" className="text-foreground">
                Date
              </Label>
              <Input
                id="ledger-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="rounded-lg border-input bg-background"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ledger-cycle" className="text-foreground">
              Related Investment Cycle <span className="text-muted-foreground">(Optional)</span>
            </Label>
            <Select value={relatedCycleId} onValueChange={setRelatedCycleId}>
              <SelectTrigger id="ledger-cycle" className="w-full rounded-lg border-input bg-background">
                <SelectValue placeholder="None (General Organization)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None (General Organization)</SelectItem>
                {cycles.map((cycle) => (
                  <SelectItem key={cycle.id} value={cycle.id}>
                    {cycle.cycleName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="gap-2 pt-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              variant={entryType === "EXPENSE" ? "destructive" : "default"}
              className="rounded-lg"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {entryType === "EXPENSE" ? "Record Expense" : "Record Income"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
