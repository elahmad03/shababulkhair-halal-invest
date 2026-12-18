"use client";

import { Badge } from "@/components/ui/badge";
import type { EmergencyStatus } from "@/store/modules/emergency";
import { Ban, CheckCircle2, Clock, DollarSign } from "lucide-react";

const statusConfig: Record<
  EmergencyStatus,
  { label: string; className: string; icon: typeof Clock }
> = {
  PENDING: {
    label: "Pending Review",
    className: "border-transparent bg-secondary text-secondary-foreground",
    icon: Clock,
  },
  APPROVED: {
    label: "Approved",
    className: "border-transparent bg-primary/10 text-primary",
    icon: CheckCircle2,
  },
  TRANSFERRED: {
    label: "Transferred",
    className: "border-transparent bg-primary/15 text-primary",
    icon: DollarSign,
  },
  COMPLETED: {
    label: "Completed",
    className: "border-transparent bg-primary text-primary-foreground",
    icon: CheckCircle2,
  },
  REJECTED: {
    label: "Rejected",
    className: "border-transparent bg-destructive/10 text-destructive",
    icon: Ban,
  },
};

export function EmergencyStatusBadge({ status }: { status: EmergencyStatus }) {
  const config = statusConfig[status] ?? {
    label: status,
    className: "border-border bg-muted text-muted-foreground",
    icon: Clock,
  };
  const Icon = config.icon;

  return (
    <Badge className={config.className}>
      <Icon className="mr-1 h-3.5 w-3.5" />
      {config.label}
    </Badge>
  );
}
