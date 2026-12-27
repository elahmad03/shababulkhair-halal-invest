"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function OfflineActions() {
  const [isBackOnline, setIsBackOnline] = useState(false);

  useEffect(() => {
    const updateStatus = () => setIsBackOnline(navigator.onLine);
    updateStatus();

    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {isBackOnline && (
        <p className="rounded-lg border border-border bg-primary/10 px-3 py-2 text-center text-xs font-medium text-primary">
          Connection restored. Tap Retry to reload your portal.
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          onClick={() => window.location.reload()}
          className="flex-1 rounded-lg"
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Retry Connection
        </Button>
        <Button variant="outline" asChild className="flex-1 rounded-lg">
          <Link href="/user/dashboard">
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
