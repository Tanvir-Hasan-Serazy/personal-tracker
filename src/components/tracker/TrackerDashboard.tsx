"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  X,
} from "lucide-react";

import {
  createActivityAction,
  deleteActivityAction,
  startTimerAction,
  stopTimerAction,
  updateActivityAction,
} from "@/app/actions/tracking";
import { Timer } from "@/components/landing/TimerClock";
import { ActivityCard } from "@/components/tracker/ActivityCard";
import { formatDateKeyLabel } from "@/lib/tracking/dates";
import type { TrackedActivity } from "@/lib/tracking/types";

type ActivityModal =
  | { mode: "create" }
  | { mode: "edit"; activity: TrackedActivity };

type TrackerDashboardProps = {
  trackedActivities: TrackedActivity[];
  serverNow: string;
  todayKey: string;
  currentMonthKey: string;
  timeZone: string;
};

const week = [
  { day: "Mon", date: 7, calories: 2140, training: "Upper body" },
  { day: "Tue", date: 8, calories: 1980, training: "Walk" },
  { day: "Wed", date: 9, calories: 2260, training: "Lower body" },
  { day: "Thu", date: 10, calories: 2050, training: "Mobility" },
  { day: "Fri", date: 11, calories: 2190, training: "Upper body" },
  { day: "Sat", date: 12, calories: 2340, training: "Long walk" },
  { day: "Sun", date: 13, calories: 0, training: "Today" },
];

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
  const [timerError, setTimerError] = useState("");

  const [activityModal, setActivityModal] = useState<ActivityModal | null>(
    null,
  );
  const [name, setName] = useState("");
  const [hours, setHours] = useState("");
  const [target, setTarget] = useState("");
  const [formError, setFormError] = useState("");
  const [activityPending, setActivityPending] = useState<
    "create" | "update" | "delete" | null
  >(null);

  const [calories, setCalories] = useState("");
  const [training, setTraining] = useState("");
  const [saved, setSaved] = useState(false);
  const [selectedDay, setSelectedDay] = useState(6);

  const [, startTransition] = useTransition();
  const selectedActivity =
    trackedActivities.find((activity) => activity.id === selectedId) ?? null;
  const timerBusy = timerPendingId !== null;
  const activityBusy = activityPending !== null;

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
    setTimerError("");

    const formData = new FormData();
    formData.set("id", activityId);

    startTransition(async () => {
      const result =
        operation === "start"
          ? await startTimerAction(formData)
          : await stopTimerAction(formData);

      setTimerPendingId(null);

      if ("error" in result) {
        setTimerError(result.error);
        return;
      }

      if (operation === "stop") {
        setSelectedId(null);
        setOpenCalendarId(null);
      }
    });
  }

  function openCreateModal() {
    setActivityModal({ mode: "create" });
    setName("");
    setHours("");
    setTarget("");
    setFormError("");
  }

  function openEditModal(activity: TrackedActivity) {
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

  function deleteActivity(activity: TrackedActivity) {
    if (timerBusy || activityBusy) return;

    const confirmed = window.confirm(
      `Delete "${activity.name}"? Its tracked time and streak history will be removed.`,
    );
    if (!confirmed) return;

    const formData = new FormData();
    formData.set("id", activity.id);
    setActivityPending("delete");

    startTransition(async () => {
      const result = await deleteActivityAction(formData);
      setActivityPending(null);

      if ("error" in result) {
        setTimerError(result.error);
        return;
      }

      if (selectedId === activity.id) {
        setSelectedId(null);
        setOpenCalendarId(null);
      }
      if (openCalendarId === activity.id) {
        setOpenCalendarId(null);
      }
    });
  }

  function saveCheckin() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  }

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-341.5 flex justify-between gap-4 px-4 py-6 lg:py-9"
    >
      <div className="space-y-5">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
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
            className="rounded-xl border border-dashed border-border bg-card/40 px-5 py-6 text-center"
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
          className="rounded-xl border border-border bg-card"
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
              trackedActivities.map((activity) => (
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
                  onDelete={() => deleteActivity(activity)}
                />
              ))
            )}
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-6">
        <section
          aria-labelledby="summary-heading"
          className="rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Time invested</p>
              <h2 id="summary-heading" className="mt-1 text-lg font-semibold">
                This week
              </h2>
            </div>
            <CalendarDays
              size={19}
              className="text-chart-3"
              aria-hidden="true"
            />
          </div>
          <div className="mt-7 flex items-end gap-3">
            <span className="font-mono text-4xl font-semibold tracking-tight">
              18<span className="text-xl text-muted-foreground">h</span> 42
              <span className="text-xl text-muted-foreground">m</span>
            </span>
            <span className="mb-1 inline-flex items-center gap-1 text-sm text-chart-2">
              <ArrowUpRight size={15} /> 12%
            </span>
          </div>
          <div
            className="mt-6 flex h-16 items-end gap-2"
            aria-label="Daily time invested chart"
          >
            {[42, 64, 51, 78, 58, 91, 35].map((height, index) => (
              <div
                key={index}
                className="flex flex-1 flex-col items-center gap-2"
              >
                <div
                  className={`w-full rounded-t-sm ${index === 6 ? "bg-primary" : "bg-chart-3/70"}`}
                  style={{ height: `${height}%` }}
                />
                <span className="text-[10px] text-muted-foreground">
                  {["M", "T", "W", "T", "F", "S", "S"][index]}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="checkin-heading"
          className="rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="checkin-heading" className="text-lg font-semibold">
                Daily check-in
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                A small note on how you showed up.
              </p>
            </div>
            <span className="rounded-md bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">
              Dec 13
            </span>
          </div>
          <div className="mt-5">
            <label
              htmlFor="calories"
              className="mb-2 block text-sm font-medium"
            >
              Calories <span className="text-muted-foreground">(kcal)</span>
            </label>
            <input
              id="calories"
              inputMode="numeric"
              value={calories}
              onChange={(event) => setCalories(event.target.value)}
              placeholder="e.g. 2,100"
              className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>
          <div className="mt-4">
            <label
              htmlFor="training"
              className="mb-2 block text-sm font-medium"
            >
              Body parts trained
            </label>
            <input
              id="training"
              value={training}
              onChange={(event) => setTraining(event.target.value)}
              placeholder="e.g. Upper body, legs…"
              className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>
          <button
            type="button"
            onClick={saveCheckin}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border bg-secondary px-4 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Check size={17} /> {saved ? "Check-in saved" : "Save check-in"}
          </button>
        </section>

        <section
          aria-labelledby="history-heading"
          className="rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 id="history-heading" className="text-lg font-semibold">
                Recent check-ins
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Select a day to review your week.
              </p>
            </div>
            <div className="flex gap-1">
              <button
                aria-label="Previous week"
                className="grid size-10 place-items-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                aria-label="Next week"
                className="grid size-10 place-items-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {week.map((entry, index) => (
              <button
                key={entry.day}
                onClick={() => setSelectedDay(index)}
                aria-pressed={selectedDay === index}
                className={`min-h-24 rounded-lg border p-2 text-left transition-colors sm:p-3 ${selectedDay === index ? "border-primary bg-primary/10" : "border-border hover:bg-accent"}`}
              >
                <span className="block text-xs text-muted-foreground">
                  {entry.day}
                </span>
                <span className="mt-1 block text-lg font-semibold tabular-nums">
                  {entry.date}
                </span>
                <span className="mt-2 hidden truncate text-xs text-muted-foreground sm:block">
                  {entry.calories ? `${entry.calories} kcal` : entry.training}
                </span>
                <span
                  className={`mt-2 block size-1.5 rounded-full ${entry.calories ? "bg-chart-2" : "bg-muted-foreground/50"}`}
                />
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Selected: {week[selectedDay].day}, Dec {week[selectedDay].date} ·{" "}
            {week[selectedDay].calories
              ? `${week[selectedDay].calories} kcal · ${week[selectedDay].training}`
              : "No check-in yet"}
          </p>
        </section>
      </div>

      {activityModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-5"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeActivityModal();
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeActivityModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-dialog-title"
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
    </main>
  );
}
