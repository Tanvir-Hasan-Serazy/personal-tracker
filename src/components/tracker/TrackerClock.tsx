"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Activity, ArrowRight, Clock3, Play, StopCircle } from "lucide-react";

import { startTimerAction, stopTimerAction } from "@/app/actions/tracking";
import { Timer } from "@/components/landing/TimerClock";
import { ActivityProgress } from "@/components/tracker/ActivityProgress";
import AnalogClock from "@/components/ui/analog-clock";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateKeyLabel } from "@/lib/tracking/dates";
import type { TrackedActivity } from "@/lib/tracking/types";
import { cn } from "@/lib/utils";

type TrackerClockProps = {
  trackedActivities: TrackedActivity[];
  serverNow: string;
  todayKey: string;
  timeZone: string;
};

export function TrackerClock({
  trackedActivities,
  serverNow,
  todayKey,
  timeZone,
}: TrackerClockProps) {
  const runningActivity =
    trackedActivities.find((activity) => activity.timerStartedAt !== null) ??
    null;

  const [selectedId, setSelectedId] = useState<string | null>(
    () => runningActivity?.id ?? null,
  );
  const [timerPendingId, setTimerPendingId] = useState<string | null>(null);
  const [optimisticStopped, setOptimisticStopped] = useState<{
    id: string;
    totalSeconds: number;
  } | null>(null);
  const [timerError, setTimerError] = useState("");
  const [nowMs, setNowMs] = useState(() => new Date(serverNow).getTime());
  const [, startTransition] = useTransition();

  useEffect(() => {
    const renderedAt = new Date(serverNow).getTime();
    const mountedAt = Date.now();
    const tick = () => setNowMs(renderedAt + (Date.now() - mountedAt));

    tick();
    const clock = window.setInterval(tick, 1000);

    return () => window.clearInterval(clock);
  }, [serverNow]);

  const displayActivities = trackedActivities.map((activity) => {
    if (activity.id !== optimisticStopped?.id || !activity.timerStartedAt) {
      return activity;
    }
    return {
      ...activity,
      totalSeconds: optimisticStopped.totalSeconds,
      timerStartedAt: null,
    };
  });
  const selectedActivity =
    displayActivities.find((activity) => activity.id === selectedId) ?? null;
  const timerBusy = timerPendingId !== null;

  const currentDate = new Date(nowMs);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
  }).format(currentDate);
  const date = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(currentDate);

  function selectActivity(activity: TrackedActivity) {
    setSelectedId(activity.id);
    setTimerError("");
  }

  function runTimerAction(activityId: string, operation: "start" | "stop") {
    if (timerBusy) return;

    setSelectedId(activityId);
    setTimerPendingId(activityId);
    if (operation === "stop") {
      const activity = trackedActivities.find((item) => item.id === activityId);
      if (activity?.timerStartedAt) {
        const elapsedSeconds = Math.max(
          0,
          Math.floor(
            (nowMs - new Date(activity.timerStartedAt).getTime()) / 1000,
          ),
        );
        setOptimisticStopped({
          id: activityId,
          totalSeconds: activity.totalSeconds + elapsedSeconds,
        });
      }
    }
    setTimerError("");

    const formData = new FormData();
    formData.set("id", activityId);

    startTransition(async () => {
      const actionStartedAt = performance.now();
      const result =
        operation === "start"
          ? await startTimerAction(formData)
          : await stopTimerAction(formData);
      console.info("[timer-action-roundtrip]", {
        operation,
        durationMs: Math.round(performance.now() - actionStartedAt),
      });

      setTimerPendingId(null);

      if ("error" in result) {
        setOptimisticStopped(null);
        setTimerError(result.error);
        return;
      }

      if (operation === "stop") {
        setSelectedId(null);
        setOptimisticStopped(null);
      }
    });
  }

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col py-6 sm:px-6 lg:px-8 lg:py-9"
    >
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end px-2 md:px-0">
        <div>
          <p className="mb-1.5 text-sm text-muted-foreground">
            {formatDateKeyLabel(todayKey)}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Clock &amp; focus.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Keep an eye on the clock while your active session stays in sync.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Activity size={16} /> Ledger
          </Link>
          <Link
            href="/clock"
            aria-current="page"
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground"
          >
            <Clock3 size={16} className="text-primary" /> Clock
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-5">
          <Timer
            key={`${selectedActivity?.id ?? "none"}:${selectedActivity?.timerStartedAt ?? "idle"}:${selectedActivity?.totalSeconds ?? 0}:${serverNow}`}
            activity={selectedActivity}
            serverNow={serverNow}
            timeZone={timeZone}
            pending={timerBusy}
            pendingOperation={
              timerPendingId === selectedActivity?.id ? "stop" : null
            }
            error={timerError}
            onStart={() =>
              selectedActivity && runTimerAction(selectedActivity.id, "start")
            }
            onStop={() =>
              selectedActivity && runTimerAction(selectedActivity.id, "stop")
            }
          />

          <section
            aria-labelledby="clock-activities-heading"
            className="rounded-xl border border-border bg-card mx-2 md:mx-0"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
              <div>
                <h2
                  id="clock-activities-heading"
                  className="text-lg font-semibold"
                >
                  Focus activities
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Select an activity or switch the running timer.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                Manage <ArrowRight size={14} />
              </Link>
            </div>

            {timerError && !selectedActivity && (
              <p
                role="alert"
                className="border-b border-border px-4 py-2 text-sm text-destructive"
              >
                {timerError}
              </p>
            )}

            <div className="space-y-2.5 p-3 sm:p-4">
              {trackedActivities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-5 py-8 text-center">
                  <Activity
                    size={22}
                    className="mx-auto text-muted-foreground/70"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-medium">No activities yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add your first activity in the ledger to start tracking.
                  </p>
                  <Link
                    href="/"
                    className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Open ledger <ArrowRight size={15} />
                  </Link>
                </div>
              ) : (
                displayActivities.map((activity) => {
                  const isRunning = activity.timerStartedAt !== null;
                  const isSelected = selectedActivity?.id === activity.id;
                  const isPending = timerPendingId === activity.id;

                  return (
                    <div
                      key={activity.id}
                      onClick={() => selectActivity(activity)}
                      className={cn(
                        "cursor-pointer rounded-xl border p-3.5 transition-colors sm:px-4",
                        isSelected
                          ? "border-primary bg-primary/[0.035] ring-1 ring-primary/30"
                          : "border-border hover:border-border/80",
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            selectActivity(activity);
                          }}
                          aria-pressed={isSelected}
                          className="min-w-0 flex-1 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: activity.color }}
                            />
                            <span className="truncate font-semibold">
                              {activity.name}
                            </span>
                            {isRunning ? (
                              <Badge
                                variant="outline"
                                className="border-chart-2/35 bg-chart-2/10 px-1.5 py-0 text-[10px] text-chart-2"
                              >
                                Active
                              </Badge>
                            ) : isSelected ? (
                              <Badge
                                variant="outline"
                                className="px-1.5 py-0 text-[10px] text-muted-foreground"
                              >
                                Selected
                              </Badge>
                            ) : null}
                          </span>
                        </button>

                        <Button
                          type="button"
                          variant={isRunning ? "destructive" : "default"}
                          size="sm"
                          disabled={isPending || timerBusy}
                          onClick={(event) => {
                            event.stopPropagation();
                            runTimerAction(
                              activity.id,
                              isRunning ? "stop" : "start",
                            );
                          }}
                          className="min-h-8 shrink-0 gap-1.5 px-3 text-xs font-semibold"
                        >
                          {isRunning ? (
                            <StopCircle aria-hidden="true" />
                          ) : (
                            <Play aria-hidden="true" fill="currentColor" />
                          )}
                          {isPending
                            ? "Saving…"
                            : isRunning
                              ? "Stop timer"
                              : "Start timer"}
                        </Button>
                      </div>

                      <ActivityProgress
                        className="mt-2.5"
                        activity={activity}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        <aside
          aria-label="Current time"
          className="flex flex-col items-center gap-5 lg:w-90 mx-2 md:mx-0"
        >
          <section className="w-full rounded-xl border border-border bg-card p-5 text-center">
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Clock3 size={14} className="text-primary" aria-hidden="true" />
              <span>{timeZone}</span>
            </div>
            <p className="mt-2 font-mono text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl">
              {time}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">{date}</p>
          </section>

          <AnalogClock className="mx-auto" />
        </aside>
      </div>
    </main>
  );
}
