"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Activity, CalendarDays, Clock3, Plus, Trash2, X } from "lucide-react";

import {
  createActivityAction,
  deleteActivityAction,
  startTimerAction,
  stopTimerAction,
  updateActivityAction,
} from "@/app/actions/tracking";
import { Timer } from "@/components/landing/TimerClock";
import { ActivityCard } from "@/components/tracker/ActivityCard";
import { DailyCheckIn } from "@/components/tracker/DailyCheckIn";
import { RecentCheckIns } from "@/components/tracker/RecentCheckIns";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DailyLogEntry } from "@/lib/tracking/daily-logs";
import type { RecentDailyLogItem } from "@/lib/tracking/dashboard";
import { formatDateKeyLabel } from "@/lib/tracking/dates";
import type { TrackedActivity } from "@/lib/tracking/types";
import { formatSecondsAsDuration } from "@/lib/tracking/duration";

type ActivityModal =
  | { mode: "create" }
  | { mode: "edit"; activity: TrackedActivity };

type TrackerDashboardProps = {
  trackedActivities: TrackedActivity[];
  serverNow: string;
  todayKey: string;
  currentMonthKey: string;
  timeZone: string;
  selectedDateKey: string;
  selectedDateError: string;
  selectedDailyLog: DailyLogEntry | null;
  recentDailyLogs: RecentDailyLogItem[];
};

function formatSecondsForInput(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return minutes === 0
    ? String(hours)
    : `${hours}:${String(minutes).padStart(2, "0")}`;
}

export function TrackerDashboard({
  trackedActivities,
  serverNow,
  todayKey,
  currentMonthKey,
  timeZone,
  selectedDateKey,
  selectedDateError,
  selectedDailyLog,
  recentDailyLogs,
}: TrackerDashboardProps) {
  const runningActivity =
    trackedActivities.find((activity) => activity.timerStartedAt !== null) ??
    null;
  const [selectedId, setSelectedId] = useState<string | null>(
    () => runningActivity?.id ?? null,
  );
  const [openCalendarId, setOpenCalendarId] = useState<string | null>(
    () => runningActivity?.id ?? null,
  );
  const [timerPendingId, setTimerPendingId] = useState<string | null>(null);
  const [optimisticStopped, setOptimisticStopped] = useState<{
    id: string;
    totalSeconds: number;
  } | null>(null);
  const [timerError, setTimerError] = useState("");

  const [activityModal, setActivityModal] = useState<ActivityModal | null>(
    null,
  );
  const [activityToDelete, setActivityToDelete] =
    useState<TrackedActivity | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [name, setName] = useState("");
  const [hours, setHours] = useState("");
  const [target, setTarget] = useState("");
  const [formError, setFormError] = useState("");
  const [activityPending, setActivityPending] = useState<
    "create" | "update" | "delete" | null
  >(null);
  const activityDialogRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dialogWasOpenRef = useRef(false);

  const [, startTransition] = useTransition();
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
  const activityBusy = activityPending !== null;
  const totalTrackedSeconds = trackedActivities.reduce(
    (total, activity) => total + activity.totalSeconds,
    0,
  );
  const activeCount = trackedActivities.filter(
    (activity) => activity.timerStartedAt !== null,
  ).length;

  useEffect(() => {
    if (activityModal) {
      dialogWasOpenRef.current = true;
      return;
    }

    if (dialogWasOpenRef.current) {
      dialogWasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [activityModal]);

  function rememberDialogFocus() {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }

  function trapDialogFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;

    const dialog = activityDialogRef.current;
    if (!dialog) return;

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getAttribute("aria-hidden") !== "true");
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function selectActivity(activity: TrackedActivity) {
    setSelectedId(activity.id);
    setOpenCalendarId(activity.id);
    setTimerError("");
  }

  function toggleCalendar(activity: TrackedActivity) {
    setSelectedId(activity.id);
    setOpenCalendarId((current) =>
      current === activity.id ? null : activity.id,
    );
    setTimerError("");
  }

  function runTimerAction(activityId: string, operation: "start" | "stop") {
    if (timerBusy || activityBusy) return;

    setSelectedId(activityId);
    if (operation === "start") setOpenCalendarId(activityId);
    setTimerPendingId(activityId);
    if (operation === "stop") {
      const activity = trackedActivities.find((item) => item.id === activityId);
      if (activity?.timerStartedAt) {
        const elapsedSeconds = Math.max(
          0,
          Math.floor(
            (new Date(serverNow).getTime() -
              new Date(activity.timerStartedAt).getTime()) /
              1000,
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
        setOpenCalendarId(null);
        setOptimisticStopped(null);
      }
    });
  }

  function openCreateModal() {
    rememberDialogFocus();
    setActivityModal({ mode: "create" });
    setName("");
    setHours("");
    setTarget("");
    setFormError("");
  }

  function openEditModal(activity: TrackedActivity) {
    rememberDialogFocus();
    setActivityModal({ mode: "edit", activity });
    setName(activity.name);
    setHours(formatSecondsForInput(activity.totalSeconds));
    setTarget(
      activity.targetSeconds === null
        ? ""
        : formatSecondsForInput(activity.targetSeconds),
    );
    setFormError("");
  }

  function closeActivityModal() {
    if (activityPending !== null) return;
    setActivityModal(null);
    setFormError("");
  }

  function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activityModal || activityBusy) return;

    const formData = new FormData();
    formData.set("name", name);
    if (activityModal.mode === "create") {
      formData.set("startingTotal", hours);
    } else {
      formData.set("id", activityModal.activity.id);
      formData.set("total", hours);
    }
    formData.set("target", target);

    setActivityPending(activityModal.mode === "create" ? "create" : "update");
    setFormError("");

    startTransition(async () => {
      const result =
        activityModal.mode === "create"
          ? await createActivityAction(formData)
          : await updateActivityAction(formData);

      setActivityPending(null);

      if ("error" in result) {
        const fieldMessages = result.fieldErrors
          ? Object.values(result.fieldErrors).flat().join(" ")
          : "";
        setFormError(fieldMessages || result.error);
        return;
      }

      setActivityModal(null);
    });
  }

  function requestDeleteActivity(activity: TrackedActivity) {
    if (timerBusy || activityBusy) return;

    setDeleteError("");
    setActivityToDelete(activity);
  }

  function confirmDeleteActivity() {
    const activity = activityToDelete;
    if (!activity || timerBusy || activityBusy) return;

    const formData = new FormData();
    formData.set("id", activity.id);
    setActivityPending("delete");
    setDeleteError("");

    startTransition(async () => {
      const result = await deleteActivityAction(formData);
      setActivityPending(null);

      if ("error" in result) {
        setDeleteError(result.error);
        return;
      }

      if (selectedId === activity.id) {
        setSelectedId(null);
        setOpenCalendarId(null);
      }
      if (openCalendarId === activity.id) {
        setOpenCalendarId(null);
      }
      setActivityToDelete(null);
    });
  }

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-7xl flex-col gap-5 py-5 sm:gap-6 sm:px-6 sm:py-7 lg:flex-row lg:items-start lg:px-8 lg:py-9"
    >
      <div className="min-w-0 space-y-5 lg:flex-1">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end px-2">
          <div>
            <p className="mb-1.5 text-sm text-muted-foreground">
              {formatDateKeyLabel(todayKey)}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Your day, in focus.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Pick an activity, start the timer, and let your streak build.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/"
              aria-current="page"
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground"
            >
              <Activity size={16} className="text-primary" /> Ledger
            </Link>
            <Link
              href="/clock"
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Clock3 size={16} /> Clock
            </Link>
          </div>
        </div>
        <Timer
          key={`${selectedActivity?.id ?? "none"}:${selectedActivity?.timerStartedAt ?? "idle"}:${selectedActivity?.totalSeconds ?? 0}:${serverNow}`}
          activity={selectedActivity}
          serverNow={serverNow}
          timeZone={timeZone}
            pending={timerBusy}
            pendingOperation={timerPendingId === selectedActivity?.id ? "stop" : null}
          error={timerError}
          onStart={() =>
            selectedActivity && runTimerAction(selectedActivity.id, "start")
          }
          onStop={() =>
            selectedActivity && runTimerAction(selectedActivity.id, "stop")
          }
        />

        {!selectedActivity && trackedActivities.length > 0 && (
          <section
            aria-label="Activity streak calendar"
            className="rounded-xl border border-dashed border-border bg-card/40 px-5 py-6 text-center mx-2 md:mx-0"
          >
            <CalendarDays
              size={18}
              className="mx-auto text-muted-foreground/70"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Select an activity to see its calendar.
            </p>
          </section>
        )}

        <section
          aria-labelledby="activities-heading"
          className="rounded-xl border border-border bg-card mx-2 md:mx-0"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
            <div>
              <h2 id="activities-heading" className="text-lg font-semibold">
                Activities
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Track cumulative hours, targets, and daily streaks.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              disabled={activityBusy || timerBusy}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <Plus size={17} />{" "}
              <span className="hidden sm:inline">Add activity</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>

          {timerError && !selectedActivity && (
            <p
              role="alert"
              className="border-b border-border px-4 py-2 text-sm text-destructive"
            >
              {timerError}
            </p>
          )}

          <div className="space-y-3 p-3 sm:p-4">
            {trackedActivities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center">
                <Activity
                  size={22}
                  className="mx-auto text-muted-foreground/70"
                  aria-hidden="true"
                />
                <p className="mt-3 font-medium">No activities yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add your first activity to start tracking time.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  disabled={activityBusy || timerBusy}
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  <Plus size={16} /> Add activity
                </button>
              </div>
            ) : (
              displayActivities.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  selected={selectedActivity?.id === activity.id}
                  calendarOpen={
                    selectedActivity?.id === activity.id &&
                    openCalendarId === activity.id
                  }
                  pending={timerPendingId === activity.id}
                  disabled={timerBusy || activityBusy}
                  todayKey={todayKey}
                  currentMonthKey={currentMonthKey}
                  onSelect={() => selectActivity(activity)}
                  onToggleCalendar={() => toggleCalendar(activity)}
                  onStart={() => runTimerAction(activity.id, "start")}
                  onStop={() => runTimerAction(activity.id, "stop")}
                  onEdit={() => openEditModal(activity)}
                  onDelete={() => requestDeleteActivity(activity)}
                />
              ))
            )}
          </div>
        </section>
      </div>

      <div className="mx-2 flex min-w-0 flex-col gap-6 md:mx-0 lg:w-full lg:min-w-[19rem] lg:max-w-[25rem] lg:flex-none">
        <section
          aria-label="Tracker overview"
          className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-card"
        >
          <div className="min-w-0 px-4 py-4 sm:px-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Tracked total
            </p>
            <p className="mt-1 truncate font-mono text-xl font-semibold tabular-nums sm:text-2xl">
              {formatSecondsAsDuration(totalTrackedSeconds)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Across {trackedActivities.length}{" "}
              {trackedActivities.length === 1 ? "activity" : "activities"}
            </p>
          </div>
          <div className="min-w-0 px-4 py-4 sm:px-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Timer status
            </p>
            <p className="mt-1 truncate font-mono text-xl font-semibold tabular-nums sm:text-2xl">
              {activeCount ? "Running" : "Paused"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {runningActivity ? runningActivity.name : "No active activity"}
            </p>
          </div>
        </section>

        <DailyCheckIn
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
          selectedDateError={selectedDateError}
          entry={selectedDailyLog}
        />

        <RecentCheckIns
          recentDailyLogs={recentDailyLogs}
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
        />
      </div>

      {activityModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-5"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeActivityModal();
            trapDialogFocus(event);
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeActivityModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-dialog-title"
            ref={activityDialogRef}
            className="w-full max-w-lg rounded-t-xl border border-border bg-card p-5 shadow-2xl sm:rounded-xl sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="activity-dialog-title"
                  className="text-xl font-semibold"
                >
                  {activityModal.mode === "create"
                    ? "Add activity"
                    : "Edit activity"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {activityModal.mode === "create"
                    ? "Set a starting total and an optional goal."
                    : "Adjust the total, target, or name."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={closeActivityModal}
                disabled={activityBusy}
                className="grid size-10 place-items-center rounded-md border border-border hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveActivity} className="space-y-4">
              <div>
                <label
                  htmlFor="activity-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Activity name{" "}
                  <span className="text-muted-foreground">(required)</span>
                </label>
                <input
                  id="activity-name"
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Reading"
                  className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                />
              </div>
              <div>
                <label
                  htmlFor="activity-hours"
                  className="mb-2 block text-sm font-medium"
                >
                  {activityModal.mode === "create"
                    ? "Starting total"
                    : "Current total"}{" "}
                  <span className="text-muted-foreground">
                    (required, hours or h:mm)
                  </span>
                </label>
                <input
                  id="activity-hours"
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                  placeholder="0, 9.5, or 9:30"
                  className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                />
              </div>
              <div>
                <label
                  htmlFor="activity-target"
                  className="mb-2 block text-sm font-medium"
                >
                  Target{" "}
                  <span className="text-muted-foreground">
                    (optional, hours or h:mm)
                  </span>
                </label>
                <input
                  id="activity-target"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                  placeholder="12 or 12:30"
                  className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                />
              </div>
              {formError && (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              )}
              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeActivityModal}
                  disabled={activityBusy}
                  className="min-h-11 rounded-md border border-border px-4 text-sm font-medium hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={activityBusy}
                  className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
                >
                  {activityPending === "create"
                    ? "Adding…"
                    : activityPending === "update"
                      ? "Saving…"
                      : activityModal.mode === "create"
                        ? "Add activity"
                        : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {activityToDelete && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && activityPending !== "delete") {
              setActivityToDelete(null);
              setDeleteError("");
            }
          }}
        >
          <DialogContent
            role="alertdialog"
            showCloseButton={false}
            className="sm:max-w-md"
          >
            <DialogHeader className="flex-row items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
                <Trash2 size={18} aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <DialogTitle>
                  Delete &ldquo;{activityToDelete.name}&rdquo;?
                </DialogTitle>
                <DialogDescription>
                  Its tracked time and streak history will be removed
                  permanently.
                </DialogDescription>
              </div>
            </DialogHeader>
            {deleteError && (
              <p role="alert" className="text-sm text-destructive">
                {deleteError}
              </p>
            )}
            <DialogFooter className="flex-col sm:flex-row">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="outline"
                    disabled={activityBusy}
                  />
                }
              >
                Cancel
              </DialogClose>
              <Button
                type="button"
                variant="destructive"
                className="bg-destructive text-background hover:bg-destructive/90"
                disabled={activityBusy}
                onClick={confirmDeleteActivity}
              >
                {activityPending === "delete"
                  ? "Deleting…"
                  : "Delete activity"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </main>
  );
}
