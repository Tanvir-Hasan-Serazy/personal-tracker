"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { Check } from "lucide-react";

import { saveDailyLogAction } from "@/app/actions/daily-log";
import { BODY_PARTS, type BodyPartLabel } from "@/lib/schema/daily-log";
import type { DailyLogEntry } from "@/lib/tracking/daily-logs";
import { formatDateKeyLabel } from "@/lib/tracking/dates";
import { cn } from "@/lib/utils";

type DailyCheckInProps = {
  selectedDateKey: string;
  todayKey: string;
  selectedDateError: string;
  entry: DailyLogEntry | null;
};

function DailyCheckInForm({
  selectedDateKey,
  entry,
}: {
  selectedDateKey: string;
  entry: DailyLogEntry | null;
}) {
  const [calories, setCalories] = useState(() =>
    entry ? String(entry.calories) : "",
  );
  const [selectedParts, setSelectedParts] = useState<BodyPartLabel[]>(
    () => entry?.bodyParts ?? [],
  );
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggleBodyPart(part: BodyPartLabel) {
    setSaved(false);
    setSelectedParts((current) =>
      current.includes(part)
        ? current.filter((item) => item !== part)
        : [...current, part],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const formData = new FormData();
    formData.set("date", selectedDateKey);
    formData.set("calories", calories);
    for (const part of selectedParts) {
      formData.append("bodyParts", part);
    }

    setFormError("");
    setSaved(false);

    startTransition(async () => {
      const result = await saveDailyLogAction(formData);

      if ("error" in result) {
        const fieldMessages = result.fieldErrors
          ? Object.values(result.fieldErrors).flat().join(" ")
          : "";
        setFormError(fieldMessages || result.error);
        return;
      }

      setSaved(true);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <input type="hidden" name="date" value={selectedDateKey} />

      <div>
        <label htmlFor="calories" className="mb-2 block text-sm font-medium">
          Calories <span className="text-muted-foreground">(kcal)</span>
        </label>
        <input
          id="calories"
          name="calories"
          inputMode="numeric"
          value={calories}
          onChange={(event) => {
            setSaved(false);
            setCalories(event.target.value);
          }}
          placeholder="e.g. 2,150"
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
        />
      </div>

      <fieldset>
        <div className="mb-2 flex items-center justify-between gap-2">
          <legend className="text-sm font-medium">Body parts trained</legend>
          <span className="text-xs text-muted-foreground">Optional</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {BODY_PARTS.map((part) => {
            const checked = selectedParts.includes(part);

            return (
              <label
                key={part}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
                  checked
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <input
                  type="checkbox"
                  name="bodyParts"
                  value={part}
                  checked={checked}
                  onChange={() => toggleBodyPart(part)}
                  className="sr-only"
                />
                {checked && (
                  <Check
                    size={13}
                    className="text-primary"
                    aria-hidden="true"
                  />
                )}
                <span>{part}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      {saved && !formError && (
        <p role="status" aria-live="polite" className="text-sm text-chart-2">
          Saved check-in for {formatDateKeyLabel(selectedDateKey)}.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-secondary px-4 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"
      >
        <Check size={17} aria-hidden="true" />
        {pending ? "Saving…" : saved ? "Check-in saved" : "Save check-in"}
      </button>
    </form>
  );
}

export function DailyCheckIn({
  selectedDateKey,
  todayKey,
  selectedDateError,
  entry,
}: DailyCheckInProps) {
  const formKey = `${selectedDateKey}:${entry?.calories ?? "empty"}:${entry?.bodyParts.join(",") ?? ""}`;

  return (
    <section
      aria-labelledby="checkin-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="checkin-heading" className="text-lg font-semibold">
            Daily check-in
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Log calories and body parts for {formatDateKeyLabel(selectedDateKey)}.
          </p>
        </div>

        <form
          key={selectedDateKey}
          method="GET"
          action="/"
          className="flex items-center gap-1.5"
        >
          <label htmlFor="daily-log-date" className="sr-only">
            Check-in date
          </label>
          <input
            id="daily-log-date"
            type="date"
            name="date"
            max={todayKey}
            defaultValue={selectedDateKey}
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
            className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          />
          <button
            type="submit"
            className="min-h-9 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            Load
          </button>
          {selectedDateKey !== todayKey && (
            <Link
              href="/"
              className="inline-flex min-h-9 items-center rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Today
            </Link>
          )}
        </form>
      </div>

      {selectedDateError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {selectedDateError}
        </p>
      )}

      <DailyCheckInForm
        key={formKey}
        selectedDateKey={selectedDateKey}
        entry={entry}
      />
    </section>
  );
}
