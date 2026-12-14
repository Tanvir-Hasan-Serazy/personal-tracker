import Link from "next/link";

import type { RecentDailyLogItem } from "@/lib/tracking/dashboard";
import { formatDateKeyLabel } from "@/lib/tracking/dates";
import { cn } from "@/lib/utils";

type RecentCheckInsProps = {
  recentDailyLogs: RecentDailyLogItem[];
  selectedDateKey: string;
  todayKey: string;
};

export function RecentCheckIns({
  recentDailyLogs,
  selectedDateKey,
  todayKey,
}: RecentCheckInsProps) {
  return (
    <section
      aria-labelledby="history-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="mb-4">
        <h2 id="history-heading" className="text-lg font-semibold">
          Recent check-ins
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Last seven days, newest first. Select a day to view or edit.
        </p>
      </div>

      <ul className="space-y-2">
        {recentDailyLogs.map(({ dateKey, entry }) => {
          const isSelected = dateKey === selectedDateKey;
          const isToday = dateKey === todayKey;
          const href = isToday ? "/" : `/?date=${dateKey}`;

          return (
            <li key={dateKey}>
              <Link
                href={href}
                aria-current={isSelected ? "date" : undefined}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "border-border hover:bg-accent",
                )}
              >
                <div className="min-w-0">
                  <p className="font-medium tabular-nums">
                    {isToday
                      ? `Today · ${formatDateKeyLabel(dateKey)}`
                      : formatDateKeyLabel(dateKey)}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {entry
                      ? entry.bodyParts.length > 0
                        ? entry.bodyParts.join(", ")
                        : "No body parts logged"
                      : "Unlogged"}
                  </p>
                </div>

                <span
                  className={cn(
                    "shrink-0 font-mono text-xs tabular-nums",
                    entry ? "text-chart-2" : "text-muted-foreground",
                  )}
                >
                  {entry
                    ? `${entry.calories.toLocaleString("en-US")} kcal`
                    : "Unlogged"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
