"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CreateBankAccountInput } from "@/store/modules/user";

interface AddBankAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSaving: boolean;
  requireForAutoWithdraw?: boolean;
  hasExistingAccounts: boolean;
  onSubmit: (input: CreateBankAccountInput) => Promise<boolean>;
}

export function AddBankAccountDialog({
  open,
  onOpenChange,
  isSaving,
  requireForAutoWithdraw = false,
  hasExistingAccounts,
  onSubmit,
}: AddBankAccountDialogProps) {
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [isDefault, setIsDefault] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFormError(null);
      setIsDefault(!hasExistingAccounts || requireForAutoWithdraw);
    }
  }, [open, hasExistingAccounts, requireForAutoWithdraw]);

  const resetAndClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setBankName("");
      setAccountNumber("");
      setAccountName("");
      setFormError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedBank = bankName.trim();
    const trimmedNumber = accountNumber.trim();
    const trimmedName = accountName.trim();

    if (trimmedBank.length < 2) {
      setFormError("Please enter a valid bank name.");
      return;
    }
    if (!/^[0-9]{10,20}$/.test(trimmedNumber)) {
      setFormError("Account number must be 10 to 20 digits.");
      return;
    }
    if (trimmedName.length < 2) {
      setFormError("Please enter the account holder name.");
      return;
    }

    const ok = await onSubmit({
      bankName: trimmedBank,
      accountNumber: trimmedNumber,
      accountName: trimmedName,
      isDefault,
    });

    if (ok) {
      setBankName("");
      setAccountNumber("");
      setAccountName("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="rounded-xl sm:max-w-md">
        <DialogHeader className="space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <DialogTitle>
            {requireForAutoWithdraw
              ? "Add Bank Account to Enable Auto-Withdraw"
              : "Add Bank Account"}
          </DialogTitle>
          <DialogDescription>
            {requireForAutoWithdraw
              ? "Set up a payout bank account first. Once saved, auto-withdraw profit will be turned on using this account."
              : "Save a bank account for profit payouts and manual withdrawals."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="pref-bank-name">Bank Name</Label>
            <Input
              id="pref-bank-name"
              placeholder="e.g. GTBank, Access Bank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              disabled={isSaving}
              className="rounded-lg"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pref-account-number">Account Number</Label>
            <Input
              id="pref-account-number"
              inputMode="numeric"
              placeholder="0123456789"
              maxLength={20}
              value={accountNumber}
              onChange={(e) =>
                setAccountNumber(e.target.value.replace(/\D/g, ""))
              }
              disabled={isSaving}
              className="rounded-lg font-mono"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pref-account-name">Account Name</Label>
            <Input
              id="pref-account-name"
              placeholder="Full name on bank account"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              disabled={isSaving}
              className="rounded-lg"
              required
            />
          </div>

          {hasExistingAccounts && (
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="pref-bank-default"
                checked={isDefault}
                onCheckedChange={(checked) => setIsDefault(checked === true)}
                disabled={isSaving}
              />
              <Label
                htmlFor="pref-bank-default"
                className="text-xs font-normal text-muted-foreground cursor-pointer"
              >
                Set as my default bank account
              </Label>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => resetAndClose(false)}
              disabled={isSaving}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} className="rounded-lg">
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {requireForAutoWithdraw
                ? "Save & Enable Auto-Withdraw"
                : "Save Bank Account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
