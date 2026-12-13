"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OpenCyclesTab } from "./open-cycle-tab";
import { ActiveCyclesTab } from "./active-cycle-tab";
import { HistoryTab } from "./history-tab";

export function InvestmentCyclesPage() {
  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Investment Cycles
        </h1>
        <p className="text-sm text-muted-foreground">
          Explore open funding windows, track active pools, and review completed cycle returns.
        </p>
      </div>

      <Tabs defaultValue="open" className="w-full">
        <TabsList className="mb-6 grid w-full grid-cols-3 rounded-lg">
          <TabsTrigger value="open" className="rounded-md">
            Open
          </TabsTrigger>
          <TabsTrigger value="active" className="rounded-md">
            Active & Closing
          </TabsTrigger>
          <TabsTrigger value="history" className="rounded-md">
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="open">
          <OpenCyclesTab />
        </TabsContent>

        <TabsContent value="active">
          <ActiveCyclesTab />
        </TabsContent>

        <TabsContent value="history">
          <HistoryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
