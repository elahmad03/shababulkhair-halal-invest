"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Ban, CheckCircle2, Clock, DollarSign } from "lucide-react";

export type AdminEmergencyTabStatus =
  | "pending"
  | "approved"
  | "processed"
  | "rejected";

interface EmergencyStatusTabsProps {
  activeStatus: AdminEmergencyTabStatus;
  onChange: (status: AdminEmergencyTabStatus) => void;
  counts: {
    pending: number;
    approved: number;
    processed: number;
    rejected: number;
  };
}

export function EmergencyStatusTabs({
  activeStatus,
  onChange,
  counts,
}: EmergencyStatusTabsProps) {
  return (
    <Tabs
      value={activeStatus}
      onValueChange={(v) => onChange(v as AdminEmergencyTabStatus)}
    >
      <TabsList className="grid h-auto w-full grid-cols-2 gap-2 bg-muted p-1 lg:grid-cols-4">
        <TabsTrigger value="pending" className="gap-2 py-2.5">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">Pending</span>
          <Badge variant="secondary" className="ml-auto font-mono text-xs">
            {counts.pending}
          </Badge>
        </TabsTrigger>

        <TabsTrigger value="approved" className="gap-2 py-2.5">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <span className="font-medium">Approved</span>
          <Badge variant="secondary" className="ml-auto font-mono text-xs">
            {counts.approved}
          </Badge>
        </TabsTrigger>

        <TabsTrigger value="processed" className="gap-2 py-2.5">
          <DollarSign className="h-4 w-4 text-primary" />
          <span className="font-medium">Processed</span>
          <Badge variant="secondary" className="ml-auto font-mono text-xs">
            {counts.processed}
          </Badge>
        </TabsTrigger>

        <TabsTrigger value="rejected" className="gap-2 py-2.5">
          <Ban className="h-4 w-4 text-destructive" />
          <span className="font-medium">Rejected</span>
          <Badge variant="secondary" className="ml-auto font-mono text-xs">
            {counts.rejected}
          </Badge>
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
