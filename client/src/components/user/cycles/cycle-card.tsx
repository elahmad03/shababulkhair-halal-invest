import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CycleStatus } from "@/store/modules/cycle/cycle.types";

interface CycleMetric {
  label: string;
  value: string;
}

interface CycleDetailRow {
  label: string;
  value: string;
}

interface CycleCardProps {
  title: string;
  description?: string | null;
  status: CycleStatus | string;
  metrics?: CycleMetric[];
  details: CycleDetailRow[];
  buttonText: string;
  buttonVariant?: "default" | "outline" | "secondary";
  onButtonClick: () => void;
  secondaryButtonText?: string;
  onSecondaryClick?: () => void;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  OPEN_FOR_INVESTMENT: { label: "Open for Investment", variant: "default" },
  ACTIVE: { label: "Active", variant: "secondary" },
  CLOSING: { label: "Closing Window", variant: "outline" },
  COMPLETED: { label: "Completed", variant: "outline" },
  PENDING: { label: "Pending", variant: "outline" },
};

export function CycleCard({
  title,
  description,
  status,
  metrics,
  details,
  buttonText,
  buttonVariant = "default",
  onButtonClick,
  secondaryButtonText,
  onSecondaryClick,
}: CycleCardProps) {
  const statusInfo = STATUS_CONFIG[status] ?? STATUS_CONFIG.PENDING;

  return (
    <Card className="flex flex-col h-full rounded-xl border-border bg-card text-card-foreground">
      <CardHeader className="space-y-2 pb-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-xl font-bold leading-snug">{title}</CardTitle>
          <Badge variant={statusInfo.variant} className="shrink-0 rounded-md">
            {statusInfo.label}
          </Badge>
        </div>
        {description && (
          <CardDescription className="line-clamp-2 text-xs leading-relaxed">
            {description}
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {metrics && metrics.length > 0 && (
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-3">
            {metrics.map((metric, idx) => (
              <div key={idx} className="min-w-0">
                <p className="truncate text-[11px] text-muted-foreground">
                  {metric.label}
                </p>
                <p className="truncate font-mono text-sm font-semibold text-foreground">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2.5">
          {details.map((detail, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="text-muted-foreground">{detail.label}</span>
              <span className="font-mono text-right font-medium text-foreground">
                {detail.value}
              </span>
            </div>
          ))}
        </div>
      </CardContent>

      <CardFooter className="flex flex-col gap-2 pt-2 sm:flex-row">
        {secondaryButtonText && onSecondaryClick && (
          <Button
            className="w-full rounded-lg sm:flex-1"
            variant="outline"
            onClick={onSecondaryClick}
          >
            {secondaryButtonText}
          </Button>
        )}
        <Button
          className="w-full rounded-lg sm:flex-1"
          variant={buttonVariant}
          onClick={onButtonClick}
        >
          {buttonText}
        </Button>
      </CardFooter>
    </Card>
  );
}
