"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, ArrowRight, Clock3, Pause, Play } from "lucide-react";
import AnalogClock from "../ui/analog-clock";

export function TrackerClock() {
  const [now, setNow] = useState<Date | null>(null);
  const [running, setRunning] = useState(true);
  const [seconds, setSeconds] = useState(2538);

  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(
      () => setSeconds((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [running]);

  const time =
    now?.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }) ?? "--:--:--";
  const date =
    now?.toLocaleDateString([], {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }) ?? "Your local time";

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-7 sm:px-6 lg:px-8 lg:py-10"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Personal Tracker</p>
          <h1 className="mt-1 text-2xl font-semibold">Clock</h1>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium hover:bg-accent"
        >
          <Activity size={16} /> Ledger
        </Link>
      </div>
      <AnalogClock />
      <section className="my-auto mx-auto w-full max-w-3xl py-12 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-xl border border-border bg-card text-primary">
          <Clock3 size={25} />
        </div>
        <p className="mt-8 text-sm text-muted-foreground">Local time</p>
        <p className="mt-3 font-mono text-5xl font-semibold tabular-nums tracking-tight sm:text-7xl lg:text-8xl">
          {time}
        </p>
        <p className="mt-4 text-base text-muted-foreground">{date}</p>
        <div className="mx-auto mt-12 max-w-lg border-y border-border py-6">
          <p className="text-sm text-muted-foreground">Active focus</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-primary">
            {String(Math.floor(seconds / 3600)).padStart(2, "0")}:
            {String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:
            {String(seconds % 60).padStart(2, "0")}
          </p>
          <p className="mt-2 text-sm">Deep Work &amp; Writing</p>
          <button
            onClick={() => setRunning(!running)}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            {running ? <Pause size={16} /> : <Play size={16} />}{" "}
            {running ? "Pause focus" : "Resume focus"}
          </button>
        </div>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Open ledger <ArrowRight size={16} />
        </Link>
      </section>
      <footer className="py-4 text-center text-xs text-muted-foreground">
        Personal Tracker <span className="mx-2 text-border">/</span> Clock view
      </footer>
    </main>
  );
}
