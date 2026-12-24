"use client";

import { ChevronDown, Pencil, Play, StopCircle, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActivityCalendar } from "@/components/tracker/ActivityCalendar";
import { ActivityProgress } from "@/components/tracker/ActivityProgress";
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
  const calendarId = `activity-calendar-${activity.id}`;

  return (
    <article
      aria-label={`${activity.name} activity`}
      onClick={onSelect}
      className={cn(
        "cursor-pointer rounded-xl border bg-card p-4 transition-colors sm:p-5",
        selected
          ? "border-primary bg-primary/[0.035] ring-1 ring-primary/30"
          : "border-border hover:border-border/80",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          aria-pressed={selected}
          className="min-w-0 flex-1 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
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
        </button>

        <div className="flex shrink-0 gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${activity.name}`}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
          >
            <Pencil />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${activity.name}`}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <ActivityProgress className="mt-3" activity={activity} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleCalendar();
          }}
          aria-expanded={calendarOpen}
          aria-controls={calendarId}
          className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md px-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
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
          onClick={(event) => {
            event.stopPropagation();
            if (isRunning) {
              onStop();
            } else {
              onStart();
            }
          }}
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

      <div
        id={calendarId}
        hidden={!calendarOpen}
        onClick={(event) => event.stopPropagation()}
      >
        {calendarOpen && (
          <div className="mt-4">
            <ActivityCalendar
              activityId={activity.id}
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
