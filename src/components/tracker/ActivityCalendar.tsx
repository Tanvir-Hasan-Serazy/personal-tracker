"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getActivityCalendarDaysAction } from "@/app/actions/tracking";
import { getMonthGrid } from "@/lib/tracking/calendar";
import {
  addMonthKey,
  formatDateKeyLabel,
  formatMonthLabel,
} from "@/lib/tracking/dates";
import { formatSecondsAsDuration } from "@/lib/tracking/duration";
import type { ActivityDayEntry } from "@/lib/tracking/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type ActivityCalendarProps = {
  activityId: string;
  activityName: string;
  days: ActivityDayEntry[];
  color: string;
  todayKey: string;
  currentMonthKey: string;
};

export function ActivityCalendar({
  activityId,
  activityName,
  days,
  color,
  todayKey,
  currentMonthKey,
}: ActivityCalendarProps) {
  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const [daysByMonth, setDaysByMonth] = useState<
    Record<string, ActivityDayEntry[]>
  >(() => (days.length > 0 ? { [currentMonthKey]: days } : {}));
  const [loadError, setLoadError] = useState<{
    monthKey: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (daysByMonth[monthKey]) return;

    let cancelled = false;
    void getActivityCalendarDaysAction(activityId, monthKey)
      .then((result) => {
        if (cancelled) return;
        if ("error" in result) {
          setLoadError({
            monthKey,
            message: result.error ?? "Could not load this month.",
          });
          return;
        }
        setDaysByMonth((current) => ({ ...current, [monthKey]: result.days }));
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError({
            monthKey,
            message: "Could not load this month. Try again.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activityId, daysByMonth, monthKey]);

  const grid = getMonthGrid(monthKey);
  const secondsByDate = new Map(
    (daysByMonth[monthKey] ?? []).map((day) => [
      day.dateKey,
      day.trackedSeconds,
    ]),
  );
  const atCurrentMonth = monthKey >= currentMonthKey;

  return (
    <section
      aria-label={`${activityName} streak calendar`}
      className="rounded-lg border border-border/80 bg-background/35 p-3"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-medium" aria-live="polite">
          {formatMonthLabel(monthKey)}
        </p>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => setMonthKey((current) => addMonthKey(current, -1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            disabled={atCurrentMonth}
            onClick={() => setMonthKey((current) => addMonthKey(current, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div role="grid" aria-label={`${activityName} monthly activity calendar`}>
        <div
          role="row"
          className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground"
        >
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} role="columnheader">
              {weekday}
            </span>
          ))}
        </div>

        {Array.from({ length: 6 }, (_, week) => (
          <div
            key={week}
            role="row"
            className="grid grid-cols-7 gap-1 [&+&]:mt-1"
          >
            {grid.slice(week * 7, week * 7 + 7).map((day) => {
              const trackedSeconds = secondsByDate.get(day.dateKey) ?? 0;
              const complete = trackedSeconds > 0;
              const future = day.dateKey > todayKey;
              const today = day.dateKey === todayKey;
              const accessibleState = complete
                ? `${formatSecondsAsDuration(trackedSeconds)} tracked`
                : "No time tracked";

              return (
                <span
                  key={day.dateKey}
                  role="gridcell"
                  aria-current={today ? "date" : undefined}
                  aria-label={`${formatDateKeyLabel(day.dateKey)}: ${accessibleState}${future ? ", future date" : ""}`}
                  title={`${formatDateKeyLabel(day.dateKey)} · ${accessibleState}`}
                  className={cn(
                    "relative grid h-8 place-items-center rounded-md border border-transparent text-xs tabular-nums transition-colors motion-reduce:transition-none",
                    day.inCurrentMonth
                      ? "bg-secondary/55 text-foreground"
                      : "bg-secondary/20 text-muted-foreground/45",
                    future && "bg-secondary/25 text-muted-foreground/35",
                    complete && "font-semibold",
                    today && "border-primary ring-1 ring-primary/35",
                  )}
                  style={
                    complete
                      ? {
                          backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)`,
                          color,
                        }
                      : undefined
                  }
                >
                  {day.dayNumber}
                  {complete && (
                    <Check
                      aria-hidden="true"
                      className="absolute right-0.5 top-0.5 size-2"
                    />
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {!daysByMonth[monthKey] && !loadError && (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          Loading month…
        </p>
      )}
      {loadError?.monthKey === monthKey && (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {loadError.message}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-[3px]"
            style={{
              backgroundColor: `color-mix(in srgb, ${color} 55%, transparent)`,
            }}
          />
          Completed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-[3px] border border-primary"
          />
          Today
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-[3px] bg-secondary/40"
          />
          Future
        </span>
      </div>
    </section>
  );
}
