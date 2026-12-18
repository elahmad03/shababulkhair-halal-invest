"use client";

import { useState } from "react";
import { AlertCircle, Banknote, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/utils";
import {
  useCreateEmergencyRequestMutation,
  type EmergencyFundingSummary,
} from "@/store/modules/emergency";

interface EmergencyRequestFormProps {
  summary: EmergencyFundingSummary;
}

const NEW_BANK_VALUE = "__new__";

export function EmergencyRequestForm({ summary }: EmergencyRequestFormProps) {
  const [createRequest, { isLoading }] = useCreateEmergencyRequestMutation();

  const defaultBankId =
    summary.savedBankAccounts.find((b) => b.isDefault)?.id ??
    summary.savedBankAccounts[0]?.id ??
    NEW_BANK_VALUE;

  const [selectedBankId, setSelectedBankId] = useState<string>(defaultBankId);
  const [amountNaira, setAmountNaira] = useState("");
  const [reason, setReason] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");

  const maxKobo = BigInt(summary.maxEmergencyKobo || "0");
  const spendableKobo = BigInt(summary.spendableKobo || "0");
  const cycleLockedKobo = BigInt(summary.cycleLockedKobo || "0");
  const maxNairaNumber = Number(maxKobo) / 100;

  const isUsingSavedBank =
    selectedBankId !== NEW_BANK_VALUE &&
    summary.savedBankAccounts.some((b) => b.id === selectedBankId);

  const handleUseMax = () => {
    if (maxKobo <= 0n) return;
    setAmountNaira((Number(maxKobo) / 100).toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedNaira = Number(amountNaira);
    if (!Number.isFinite(parsedNaira) || parsedNaira <= 0) {
      toast.error("Please enter a valid emergency withdrawal amount.");
      return;
    }

    const amountKobo = Math.round(parsedNaira * 100);
    if (amountKobo <= 0) {
      toast.error("Amount must be greater than zero.");
      return;
    }

    if (BigInt(amountKobo) > maxKobo) {
      toast.error("Requested amount exceeds your total wallet and active cycle balance.");
      return;
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 10) {
      toast.error("Please explain your emergency reason in at least 10 characters.");
      return;
    }

    if (!isUsingSavedBank) {
      if (!bankName.trim() || accountNumber.trim().length < 10 || !accountName.trim()) {
        toast.error("Please complete your bank name, account number, and account name.");
        return;
      }
    }

    try {
      await createRequest({
        amountKobo,
        reason: trimmedReason,
        ...(isUsingSavedBank
          ? { bankAccountId: selectedBankId }
          : {
              bankName: bankName.trim(),
              accountNumber: accountNumber.trim(),
              accountName: accountName.trim(),
            }),
      }).unwrap();

      toast.success("Emergency request submitted", {
        description: "Your request has been queued for admin review.",
      });

      setAmountNaira("");
      setReason("");
      setBankName("");
      setAccountNumber("");
      setAccountName("");
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      toast.error("Submission failed", {
        description: apiErr?.data?.message || "Could not submit emergency request.",
      });
    }
  };

  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Banknote className="h-5 w-5 text-primary" />
          Request Emergency Disbursement
        </CardTitle>
        <CardDescription>
          Submit a reasoned request to withdraw funds outside the standard closing window. Approved requests draw from your spendable wallet first and active cycle capital second.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid gap-3 rounded-lg border border-border bg-muted/40 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Spendable Wallet</p>
            <p className="font-mono text-sm font-semibold text-foreground">
              {formatCurrency(spendableKobo)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Active Cycle Capital</p>
            <p className="font-mono text-sm font-semibold text-foreground">
              {formatCurrency(cycleLockedKobo)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Max Eligible</p>
            <p className="font-mono text-sm font-bold text-primary">
              {formatCurrency(maxKobo)}
            </p>
          </div>
        </div>

        {summary.hasPendingRequest && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Pending Request Active</AlertTitle>
            <AlertDescription>
              You already have an emergency disbursement request awaiting review. You can submit another once it is processed.
            </AlertDescription>
          </Alert>
        )}

        {maxKobo <= 0n && (
          <Alert variant="destructive">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>No Funds Available</AlertTitle>
            <AlertDescription>
              You currently have no spendable wallet balance or active cycle capital eligible for emergency withdrawal.
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="emergency-amount">Amount (NGN)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto px-2 py-0.5 font-mono text-xs text-primary"
                onClick={handleUseMax}
                disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
              >
                Use Max ({formatCurrency(maxKobo)})
              </Button>
            </div>
            <Input
              id="emergency-amount"
              type="number"
              min="1"
              step="0.01"
              max={maxNairaNumber > 0 ? maxNairaNumber : undefined}
              placeholder="0.00"
              value={amountNaira}
              onChange={(e) => setAmountNaira(e.target.value)}
              disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
              className="rounded-lg font-mono"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="emergency-reason">Emergency Reason</Label>
            <Textarea
              id="emergency-reason"
              rows={4}
              maxLength={1000}
              placeholder="Explain why you require an emergency disbursement outside the standard closing window..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
              className="rounded-lg"
              required
            />
            <p className="text-right font-mono text-xs text-muted-foreground">
              {reason.trim().length}/1000
            </p>
          </div>

          {summary.savedBankAccounts.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="emergency-bank-select">Destination Bank Account</Label>
              <Select
                value={selectedBankId}
                onValueChange={setSelectedBankId}
                disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
              >
                <SelectTrigger id="emergency-bank-select" className="rounded-lg">
                  <SelectValue placeholder="Choose bank account" />
                </SelectTrigger>
                <SelectContent>
                  {summary.savedBankAccounts.map((bank) => (
                    <SelectItem key={bank.id} value={bank.id}>
                      {bank.bankName} — {bank.accountNumber} ({bank.accountName})
                    </SelectItem>
                  ))}
                  <SelectItem value={NEW_BANK_VALUE}>Use a different bank account</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {!isUsingSavedBank && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="emergency-bank-name">Bank Name</Label>
                <Input
                  id="emergency-bank-name"
                  placeholder="e.g. Access Bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
                  className="rounded-lg"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="emergency-account-number">Account Number</Label>
                <Input
                  id="emergency-account-number"
                  placeholder="10-digit account number"
                  maxLength={20}
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
                  className="rounded-lg font-mono"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="emergency-account-name">Account Name</Label>
                <Input
                  id="emergency-account-name"
                  placeholder="Full account holder name"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
                  className="rounded-lg"
                  required
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            className="w-full rounded-lg"
            disabled={isLoading || summary.hasPendingRequest || maxKobo <= 0n}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Submitting Request...
              </>
            ) : (
              "Submit Emergency Request"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
