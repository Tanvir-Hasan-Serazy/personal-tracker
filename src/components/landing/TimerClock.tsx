"use client";

import { useEffect, useState } from "react";
import { Play, StopCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getRunningDurationSeconds } from "@/lib/tracking/duration";
import type { TrackedActivity } from "@/lib/tracking/types";

type TimerProps = {
  activity: TrackedActivity | null;
  serverNow: string;
  timeZone: string;
  pending: boolean;
  pendingOperation?: "start" | "stop" | null;
  optimisticStopped?: boolean;
  error: string;
  onStart: () => void;
  onStop: () => void;
};

function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function Timer({
  activity,
  serverNow,
  timeZone,
  pending,
  pendingOperation,
  optimisticStopped = false,
  error,
  onStart,
  onStop,
}: TimerProps) {
  const timerStartedAt = activity?.timerStartedAt ?? null;
  const isRunning = timerStartedAt !== null && !optimisticStopped;
  const [elapsed, setElapsed] = useState(() =>
    timerStartedAt ? getRunningDurationSeconds(timerStartedAt, serverNow) : 0,
  );

  useEffect(() => {
    if (!timerStartedAt) return;

    // Anchor the client clock to the server's render time so tab throttling
    // and client clock drift cannot make the timer fall behind.
    const renderedAt = new Date(serverNow).getTime();
    const mountedAt = Date.now();
    const tick = () => {
      setElapsed(
        getRunningDurationSeconds(
          timerStartedAt,
          new Date(renderedAt + (Date.now() - mountedAt)),
        ),
      );
    };

    tick();
    const interval = window.setInterval(tick, 1000);

    return () => window.clearInterval(interval);
  }, [serverNow, timerStartedAt]);

  const startedAtLabel = timerStartedAt
    ? new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone,
      }).format(new Date(timerStartedAt))
    : null;

  return (
    <Card
      aria-labelledby="focus-heading"
      className="overflow-hidden mx-2 md:mx-0"
    >
      <CardHeader className="flex-row items-center justify-between gap-3 border-b border-border py-3.5 sm:px-5 sm:py-4">
        <div className="flex items-center gap-2">
          <p id="focus-heading" className="text-sm text-muted-foreground">
            Today&apos;s focus
          </p>
          {isRunning && (
            <Badge
              variant="outline"
              className="border-chart-2/35 bg-chart-2/10 px-2 py-0.5 text-[10px] text-chart-2"
            >
              Running
            </Badge>
          )}
        </div>
        {startedAtLabel && (
          <p className="text-xs text-muted-foreground">
            Started at {startedAtLabel}
          </p>
        )}
      </CardHeader>

      {!activity ? (
        <CardContent className="py-8">
          <p className="text-lg font-medium text-muted-foreground pt-5">
            Select an activity
          </p>
        </CardContent>
      ) : (
        <CardContent className="py-5 sm:px-5 sm:py-6">
          <p className="text-sm text-muted-foreground">Selected activity</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight">
            {activity.name}
          </h3>

          <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <p
              className="font-mono text-4xl font-semibold tabular-nums tracking-tight text-primary sm:text-5xl"
              role="timer"
              aria-label={`${formatClock(elapsed)} elapsed`}
              aria-live="off"
            >
              {formatClock(elapsed)}
            </p>

            <Button
              type="button"
              onClick={isRunning ? onStop : onStart}
              disabled={pending}
              variant={isRunning ? "destructive" : "default"}
              className="min-h-10 gap-2 self-start px-4 sm:self-auto cursor-pointer"
            >
              {isRunning ? (
                <StopCircle size={17} aria-hidden="true" />
              ) : (
                <Play size={17} aria-hidden="true" fill="currentColor" />
              )}
              {pending
                ? (pendingOperation ?? (isRunning ? "stop" : "start")) === "stop"
                  ? "Stopping…"
                  : "Starting…"
                : isRunning
                  ? "Stop timer"
                  : "Start timer"}
            </Button>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
      )}
    </Card>
  );
}
