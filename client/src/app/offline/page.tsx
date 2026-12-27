import type { Metadata } from "next";
import Image from "next/image";
import { ShieldCheck, WifiOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OfflineActions } from "@/components/pwa/OfflineActions";

export const metadata: Metadata = {
  title: "Offline",
  description: "You are currently offline. Reconnect to access live account and investment data.",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md rounded-xl border-border">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex items-center gap-2">
            <Image
              src="/logo.png"
              alt="Shababul Khair"
              width={36}
              height={36}
              className="object-contain"
              priority
            />
            <span className="text-sm font-semibold tracking-wide text-foreground">
              Shababul Khair
            </span>
          </div>

          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <WifiOff className="h-7 w-7" />
          </div>

          <CardTitle className="pt-2 text-xl">You&apos;re Offline</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            No active internet connection was detected. Live wallet balances,
            investment cycles, and transactions require a live connection.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              Your funds, shareholdings, and ledger records remain securely
              protected on our servers.
            </span>
          </div>

          <OfflineActions />
        </CardContent>
      </Card>
    </div>
  );
}
