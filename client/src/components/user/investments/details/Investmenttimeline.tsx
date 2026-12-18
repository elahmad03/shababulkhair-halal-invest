import { CheckCircle2, Circle, TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export interface TimelineEvent {
  label: string;
  date: Date | null;
  completed: boolean;
  icon?: "check" | "money";
}

interface InvestmentTimelineProps {
  events: TimelineEvent[];
}

const InvestmentTimeline = ({ events }: InvestmentTimelineProps) => {
  return (
    <div className="space-y-2">
      {events.map((event, index) => (
        <div key={index} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
                event.completed
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {event.icon === "money" ? (
                <TrendingUp className="h-4 w-4" />
              ) : event.completed ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Circle className="h-4 w-4" />
              )}
            </div>
            {index < events.length - 1 && (
              <div
                className={cn(
                  "my-1 w-0.5 flex-1 min-h-[32px]",
                  event.completed ? "bg-primary" : "bg-border"
                )}
              />
            )}
          </div>

          <div className="flex-1 pb-6">
            <h4
              className={cn(
                "text-sm font-semibold",
                event.completed ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {event.label}
            </h4>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {event.date
                ? format(event.date, "MMM dd, yyyy 'at' h:mm a")
                : "Pending"}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default InvestmentTimeline;
