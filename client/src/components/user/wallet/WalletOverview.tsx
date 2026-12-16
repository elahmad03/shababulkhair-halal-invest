"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion"; 
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowDownToLine, ArrowUpFromLine, Clock, Lock, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import DepositModal from "./DepositModal";
import WithdrawModal from "./WithdrawalModal";

interface WalletOverviewProps {
  balanceKobo: string;
  lockedBalanceKobo: string;
  activeCycleLockedKobo?: string;
  pendingWithdrawalKobo?: string;
}

function toSafeBigInt(val?: string): bigint {
  try {
    return BigInt(val || "0");
  } catch {
    return 0n;
  }
}

export default function WalletOverview({
  balanceKobo,
  lockedBalanceKobo,
  activeCycleLockedKobo,
  pendingWithdrawalKobo,
}: WalletOverviewProps) {
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);

  const availableKobo = toSafeBigInt(balanceKobo);
  const lockedKobo = toSafeBigInt(lockedBalanceKobo);
  const activeCycleKobo = toSafeBigInt(activeCycleLockedKobo);
  const pendingWithdrawKobo = toSafeBigInt(pendingWithdrawalKobo);
  const availableNaira = Number(availableKobo) / 100;

  useEffect(() => {
    const action = new URLSearchParams(window.location.search).get("action");
    if (action === "deposit") {
      setIsDepositOpen(true);
    } else if (action === "withdraw" && availableNaira > 0) {
      setIsWithdrawOpen(true);
    }
  }, [availableNaira]);

  return (
    <>
      <Card className="shadow-md border-border/50 relative overflow-hidden">
        {/* Subtle background decoration */}
        <div className="absolute -right-10 -top-10 h-32 w-32 bg-primary/10 rounded-full blur-3xl" />
        
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Available Balance
          </CardTitle>
        </CardHeader>
        
        <CardContent>
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl font-bold tracking-tighter"
          >
            {formatCurrency(availableKobo)}
          </motion.div>

          {(activeCycleKobo > 0n || pendingWithdrawKobo > 0n || lockedKobo > 0n) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-3 flex flex-wrap gap-2"
            >
              {activeCycleKobo > 0n && (
                <div className="inline-flex items-center text-xs sm:text-sm text-primary bg-primary/10 px-3 py-1.5 rounded-md">
                  <TrendingUp className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                  <span>{formatCurrency(activeCycleKobo)} in active cycle</span>
                </div>
              )}

              {pendingWithdrawKobo > 0n && (
                <div className="inline-flex items-center text-xs sm:text-sm text-foreground bg-muted border border-border px-3 py-1.5 rounded-md">
                  <Clock className="w-3.5 h-3.5 mr-1.5 shrink-0 text-muted-foreground" />
                  <span>{formatCurrency(pendingWithdrawKobo)} pending withdrawal</span>
                </div>
              )}

              {activeCycleKobo === 0n && pendingWithdrawKobo === 0n && lockedKobo > 0n && (
                <div className="inline-flex items-center text-xs sm:text-sm text-muted-foreground bg-muted border border-border px-3 py-1.5 rounded-md">
                  <Lock className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                  <span>{formatCurrency(lockedKobo)} locked</span>
                </div>
              )}
            </motion.div>
          )}

          <div className="mt-8 grid grid-cols-2 gap-3">
            <Button 
              className="w-full" 
              onClick={() => setIsDepositOpen(true)}
            >
              <ArrowDownToLine className="w-4 h-4 mr-2" />
              Deposit
            </Button>
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => setIsWithdrawOpen(true)}
              disabled={availableNaira <= 0}
            >
              <ArrowUpFromLine className="w-4 h-4 mr-2" />
              Withdraw
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Modals */}
      <DepositModal open={isDepositOpen} onOpenChange={setIsDepositOpen} />
      <WithdrawModal 
        open={isWithdrawOpen} 
        onOpenChange={setIsWithdrawOpen} 
        maxAmount={availableNaira} 
      />
    </>
  );
}