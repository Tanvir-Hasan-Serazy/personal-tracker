"use client";

import { ChevronDown, Pencil, Play, StopCircle, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActivityCalendar } from "@/components/tracker/ActivityCalendar";
import {
  formatSecondsAsDuration,
  getTargetProgress,
} from "@/lib/tracking/duration";
import type { TrackedActivity } from "@/lib/tracking/types";
import { cn } from "@/lib/utils";

type ActivityCardProps = {
  activity: TrackedActivity;
  selected: boolean;
  calendarOpen: boolean;
  pending: boolean;
  disabled: boolean;
  todayKey: string;
  currentMonthKey: string;
  onSelect: () => void;
  onToggleCalendar: () => void;
  onStart: () => void;
  onStop: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function ActivityCard({
  activity,
  selected,
  calendarOpen,
  pending,
  disabled,
  todayKey,
  currentMonthKey,
  onSelect,
  onToggleCalendar,
  onStart,
  onStop,
  onEdit,
  onDelete,
}: ActivityCardProps) {
  const isRunning = activity.timerStartedAt !== null;
  const progress = activity.targetSeconds
    ? getTargetProgress(activity.totalSeconds, activity.targetSeconds)
    : null;
  const percent = progress === null ? null : Math.round(progress);
  const targetMet =
    activity.targetSeconds !== null &&
    activity.totalSeconds >= activity.targetSeconds;
  const progressLabel = activity.targetSeconds
    ? `${formatSecondsAsDuration(activity.totalSeconds)} of ${formatSecondsAsDuration(activity.targetSeconds)}`
    : `${formatSecondsAsDuration(activity.totalSeconds)} logged`;
  const progressValueLabel = activity.targetSeconds
    ? targetMet
      ? "Target met · 100%"
      : `${percent}%`
    : "No target set";
  const calendarId = `activity-calendar-${activity.id}`;

  return (
    <article
      aria-label={`${activity.name} activity`}
      className={cn(
        "rounded-xl border bg-card p-4 transition-colors sm:p-5 cursor-pointer",
        selected
          ? "border-primary bg-primary/[0.035] ring-1 ring-primary/30"
          : "border-border",
      )}
    >
      <div className="flex items-start gap-2 cursor-pointer">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <span className="flex min-w-0 items-center gap-2 cursor-pointer">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full cursor-pointer"
              style={{ backgroundColor: activity.color }}
            />
            <span className="truncate font-semibold">{activity.name}</span>
            {isRunning ? (
              <Badge
                variant="outline"
                className="border-chart-2/35 bg-chart-2/10 px-1.5 py-0 text-[10px] text-chart-2"
              >
                Active
              </Badge>
            ) : selected ? (
              <Badge
                variant="outline"
                className="px-1.5 py-0 text-[10px] text-muted-foreground"
              >
                Selected
              </Badge>
            ) : null}
          </span>

          <span className="mt-1 block text-xs text-muted-foreground">
            Current streak: {activity.currentStreak}d · Longest:{" "}
            {activity.longestStreak}d
          </span>

          <span className="mt-3 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-muted-foreground">
              {progressLabel}
            </span>
            <span
              className={cn(
                "shrink-0 text-xs",
                targetMet ? "text-chart-2" : "text-muted-foreground",
              )}
            >
              {progressValueLabel}
            </span>
          </span>

          {activity.targetSeconds !== null && (
            <span
              role="progressbar"
              aria-label={`${activity.name} target progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress ?? 0)}
              className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-secondary"
            >
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${progress ?? 0}%`,
                  backgroundColor: activity.color,
                }}
              />
            </span>
          )}
        </button>

        <div className="flex shrink-0 gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${activity.name}`}
            disabled={disabled}
            onClick={onEdit}
          >
            <Pencil />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${activity.name}`}
            disabled={disabled}
            onClick={onDelete}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleCalendar}
          aria-expanded={calendarOpen}
          aria-controls={calendarId}
          className="inline-flex min-h-8 items-center gap-1 rounded-md px-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          Activity calendar
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn("transition-transform", calendarOpen && "rotate-180")}
          />
        </button>

        <Button
          type="button"
          variant={isRunning ? "destructive" : "default"}
          size="sm"
          disabled={pending || disabled}
          onClick={isRunning ? onStop : onStart}
          className="min-h-8 gap-1.5 px-3 text-xs font-semibold"
        >
          {isRunning ? (
            <StopCircle aria-hidden="true" />
          ) : (
            <Play aria-hidden="true" fill="currentColor" />
          )}
          {pending ? "Saving…" : isRunning ? "Stop timer" : "Start timer"}
        </Button>
      </div>

      <div id={calendarId} hidden={!calendarOpen}>
        {calendarOpen && (
          <div className="mt-4">
            <ActivityCalendar
              key={`${activity.id}-${todayKey}`}
              activityName={activity.name}
              days={activity.days}
              color={activity.color}
              todayKey={todayKey}
              currentMonthKey={currentMonthKey}
            />
          </div>
        )}
      </div>
    </article>
  );
}
