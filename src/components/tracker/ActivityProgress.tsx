"use client";

import type { CSSProperties } from "react";

import { Progress } from "@/components/ui/progress";
import {
  formatSecondsAsDuration,
  getRemainingSeconds,
  getTargetProgress,
} from "@/lib/tracking/duration";
import type { TrackedActivity } from "@/lib/tracking/types";
import { cn } from "@/lib/utils";

type ActivityProgressProps = {
  activity: Pick<
    TrackedActivity,
    "name" | "totalSeconds" | "targetSeconds" | "color"
  >;
  className?: string;
};

export function ActivityProgress({
  activity,
  className,
}: ActivityProgressProps) {
  const progress = activity.targetSeconds
    ? getTargetProgress(activity.totalSeconds, activity.targetSeconds)
    : null;
  const percent = progress === null ? null : Math.round(progress);
  const targetMet =
    activity.targetSeconds !== null &&
    activity.totalSeconds >= activity.targetSeconds;
  const remainingSeconds =
    activity.targetSeconds !== null && !targetMet
      ? getRemainingSeconds(activity.totalSeconds, activity.targetSeconds)
      : null;
  const progressLabel = activity.targetSeconds
    ? `${formatSecondsAsDuration(activity.totalSeconds)} of ${formatSecondsAsDuration(activity.targetSeconds)}`
    : `${formatSecondsAsDuration(activity.totalSeconds)} logged`;
  const progressValueLabel = activity.targetSeconds
    ? targetMet
      ? "Complete · 100%"
      : `${percent}% · ${formatSecondsAsDuration(remainingSeconds ?? 0)} remaining`
    : "No target set";

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-3 text-sm">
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
      </div>

      {activity.targetSeconds !== null && (
        <Progress
          value={percent ?? 0}
          aria-label={`${activity.name} target progress`}
          className="gap-0 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-secondary [&_[data-slot=progress-indicator]]:bg-(--progress-color)"
          style={{ "--progress-color": activity.color } as CSSProperties}
        />
      )}
    </div>
  );
}
