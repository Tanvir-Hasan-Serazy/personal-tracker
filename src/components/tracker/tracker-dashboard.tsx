"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
  Plus,
  Play,
  StopCircle,
  X,
} from "lucide-react";

type ActivityItem = {
  id: number;
  name: string;
  hours: number;
  target?: number;
  color: string;
  streak: number;
};

const initialActivities: ActivityItem[] = [
  { id: 1, name: "Deep Work & Writing", hours: 42.5, target: 60, color: "var(--chart-1)", streak: 8 },
  { id: 2, name: "Reading", hours: 18.25, target: 30, color: "var(--chart-2)", streak: 12 },
  { id: 3, name: "Strength training", hours: 11, target: 16, color: "var(--chart-3)", streak: 4 },
];

const week = [
  { day: "Mon", date: 7, calories: 2140, training: "Upper body" },
  { day: "Tue", date: 8, calories: 1980, training: "Walk" },
  { day: "Wed", date: 9, calories: 2260, training: "Lower body" },
  { day: "Thu", date: 10, calories: 2050, training: "Mobility" },
  { day: "Fri", date: 11, calories: 2190, training: "Upper body" },
  { day: "Sat", date: 12, calories: 2340, training: "Long walk" },
  { day: "Sun", date: 13, calories: 0, training: "Today" },
];

function formatHours(hours: number) {
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  return `${whole}h ${String(minutes).padStart(2, "0")}m`;
}

export function TrackerDashboard() {
  const [activities, setActivities] = useState(initialActivities);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(42 * 60 + 18);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [hours, setHours] = useState("");
  const [target, setTarget] = useState("");
  const [formError, setFormError] = useState("");
  const [calories, setCalories] = useState("");
  const [training, setTraining] = useState("");
  const [saved, setSaved] = useState(false);
  const [selectedDay, setSelectedDay] = useState(6);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  const timer = `${String(Math.floor(elapsed / 3600)).padStart(2, "0")}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  function addActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedHours = Number(hours);
    const parsedTarget = target.trim() ? Number(target) : undefined;
    if (!name.trim() || !Number.isFinite(parsedHours) || parsedHours < 0 || (parsedTarget !== undefined && (!Number.isFinite(parsedTarget) || parsedTarget <= 0))) {
      setFormError("Add a name and a valid non-negative starting total. Targets must be greater than zero.");
      return;
    }
    setActivities((current) => [
      ...current,
      { id: Date.now(), name: name.trim(), hours: parsedHours, target: parsedTarget, color: "var(--chart-4)", streak: 0 },
    ]);
    setName("");
    setHours("");
    setTarget("");
    setFormError("");
    setShowModal(false);
  }

  function saveCheckin() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  }

  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-sm text-muted-foreground">Sunday, December 13, 2026</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Your day, in focus.</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">A clear view of the time you’re investing and the habits you’re building.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/" aria-current="page" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground">
            <Activity size={16} className="text-primary" /> Ledger
          </Link>
          <Link href="/clock" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <Clock3 size={16} /> Clock
          </Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section aria-labelledby="focus-heading" className="overflow-hidden rounded-xl border border-border bg-card lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <div>
              <p className="text-sm text-muted-foreground">Today’s focus</p>
              <h2 id="focus-heading" className="mt-1 text-lg font-semibold">Make room for what matters</h2>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${running ? "bg-primary/15 text-primary" : "bg-secondary text-secondary-foreground"}`}>
              {running ? "Timer running" : "Ready when you are"}
            </span>
          </div>
          <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
            <div>
              <p className="text-sm text-muted-foreground">Selected activity</p>
              <p className="mt-1 text-xl font-medium">Deep Work &amp; Writing</p>
              <p className="mt-5 font-mono text-4xl font-semibold tabular-nums tracking-tight text-primary sm:text-5xl" aria-live="polite">{timer}</p>
              <p className="mt-2 text-sm text-muted-foreground">{running ? "Every minute counts. Stay with it." : "Last session · Today at 9:45 PM"}</p>
            </div>
            <button
              type="button"
              onClick={() => setRunning(!running)}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${running ? "bg-destructive text-primary-foreground hover:opacity-90" : "bg-primary text-primary-foreground hover:opacity-90"}`}
            >
              {running ? <StopCircle size={18} /> : <Play size={18} fill="currentColor" />}
              {running ? "Stop timer" : "Start focusing"}
            </button>
          </div>
        </section>

        <section aria-labelledby="summary-heading" className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Time invested</p>
              <h2 id="summary-heading" className="mt-1 text-lg font-semibold">This week</h2>
            </div>
            <CalendarDays size={19} className="text-chart-3" aria-hidden="true" />
          </div>
          <div className="mt-7 flex items-end gap-3">
            <span className="font-mono text-4xl font-semibold tracking-tight">18<span className="text-xl text-muted-foreground">h</span> 42<span className="text-xl text-muted-foreground">m</span></span>
            <span className="mb-1 inline-flex items-center gap-1 text-sm text-chart-2"><ArrowUpRight size={15} /> 12%</span>
          </div>
          <div className="mt-6 flex h-16 items-end gap-2" aria-label="Daily time invested chart">
            {[42, 64, 51, 78, 58, 91, 35].map((height, index) => (
              <div key={index} className="flex flex-1 flex-col items-center gap-2">
                <div className={`w-full rounded-t-sm ${index === 6 ? "bg-primary" : "bg-chart-3/70"}`} style={{ height: `${height}%` }} />
                <span className="text-[10px] text-muted-foreground">{["M", "T", "W", "T", "F", "S", "S"][index]}</span>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="activities-heading" className="rounded-xl border border-border bg-card lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <div>
              <h2 id="activities-heading" className="text-lg font-semibold">Activities</h2>
              <p className="mt-1 text-sm text-muted-foreground">Track cumulative hours, targets, and daily streaks.</p>
            </div>
            <button type="button" onClick={() => setShowModal(true)} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <Plus size={17} /> <span className="hidden sm:inline">Add activity</span><span className="sm:hidden">Add</span>
            </button>
          </div>
          <div className="divide-y divide-border">
            {activities.map((item) => {
              const progress = item.target ? Math.min((item.hours / item.target) * 100, 100) : undefined;
              return (
                <article key={item.id} className="px-5 py-4 sm:px-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                      <div className="min-w-0">
                        <h3 className="truncate font-medium">{item.name}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">{item.target ? `${formatHours(item.hours)} of ${item.target}h goal` : `${formatHours(item.hours)} logged`}</p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground"><Flame size={15} className="text-chart-5" /> {item.streak} days</span>
                  </div>
                  {progress !== undefined && <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: item.color }} /></div>}
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="checkin-heading" className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="checkin-heading" className="text-lg font-semibold">Daily check-in</h2>
              <p className="mt-1 text-sm text-muted-foreground">A small note on how you showed up.</p>
            </div>
            <span className="rounded-md bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">Dec 13</span>
          </div>
          <div className="mt-5">
            <label htmlFor="calories" className="mb-2 block text-sm font-medium">Calories <span className="text-muted-foreground">(kcal)</span></label>
            <input id="calories" inputMode="numeric" value={calories} onChange={(event) => setCalories(event.target.value)} placeholder="e.g. 2,100" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring" />
          </div>
          <div className="mt-4">
            <label htmlFor="training" className="mb-2 block text-sm font-medium">Body parts trained</label>
            <input id="training" value={training} onChange={(event) => setTraining(event.target.value)} placeholder="e.g. Upper body, legs…" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring" />
          </div>
          <button type="button" onClick={saveCheckin} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border bg-secondary px-4 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Check size={17} /> {saved ? "Check-in saved" : "Save check-in"}
          </button>
        </section>

        <section aria-labelledby="history-heading" className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-12">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div><h2 id="history-heading" className="text-lg font-semibold">Recent check-ins</h2><p className="mt-1 text-sm text-muted-foreground">Select a day to review your week.</p></div>
            <div className="flex gap-1">
              <button aria-label="Previous week" className="grid size-10 place-items-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"><ChevronLeft size={18} /></button>
              <button aria-label="Next week" className="grid size-10 place-items-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {week.map((entry, index) => (
              <button key={entry.day} onClick={() => setSelectedDay(index)} aria-pressed={selectedDay === index} className={`min-h-24 rounded-lg border p-2 text-left transition-colors sm:p-3 ${selectedDay === index ? "border-primary bg-primary/10" : "border-border hover:bg-accent"}`}>
                <span className="block text-xs text-muted-foreground">{entry.day}</span>
                <span className="mt-1 block text-lg font-semibold tabular-nums">{entry.date}</span>
                <span className="mt-2 hidden truncate text-xs text-muted-foreground sm:block">{entry.calories ? `${entry.calories} kcal` : entry.training}</span>
                <span className={`mt-2 block size-1.5 rounded-full ${entry.calories ? "bg-chart-2" : "bg-muted-foreground/50"}`} />
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Selected: {week[selectedDay].day}, Dec {week[selectedDay].date} · {week[selectedDay].calories ? `${week[selectedDay].calories} kcal · ${week[selectedDay].training}` : "No check-in yet"}</p>
        </section>
      </div>

      <footer className="py-7 text-center text-xs text-muted-foreground">Personal Tracker <span className="mx-2 text-border">/</span> Private workspace</footer>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="add-activity-title" className="w-full max-w-lg rounded-t-xl border border-border bg-card p-5 shadow-2xl sm:rounded-xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div><h2 id="add-activity-title" className="text-xl font-semibold">Add activity</h2><p className="mt-1 text-sm text-muted-foreground">Set a starting total and an optional goal.</p></div>
              <button type="button" aria-label="Close dialog" onClick={() => setShowModal(false)} className="grid size-10 place-items-center rounded-md border border-border hover:bg-accent"><X size={18} /></button>
            </div>
            <form onSubmit={addActivity} className="space-y-4">
              <div><label htmlFor="activity-name" className="mb-2 block text-sm font-medium">Activity name <span className="text-muted-foreground">(required)</span></label><input id="activity-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Reading" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" /></div>
              <div><label htmlFor="activity-hours" className="mb-2 block text-sm font-medium">Starting total <span className="text-muted-foreground">(hours)</span></label><input id="activity-hours" inputMode="decimal" value={hours} onChange={(event) => setHours(event.target.value)} placeholder="0 or 9.5" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" /></div>
              <div><label htmlFor="activity-target" className="mb-2 block text-sm font-medium">Target <span className="text-muted-foreground">(optional, hours)</span></label><input id="activity-target" inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="12" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring" /></div>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setShowModal(false)} className="min-h-11 rounded-md border border-border px-4 text-sm font-medium hover:bg-accent">Cancel</button>
                <button type="submit" className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">Add activity</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
