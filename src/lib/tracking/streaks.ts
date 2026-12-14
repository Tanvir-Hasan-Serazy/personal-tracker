import { addDateKeyDays, isDateKey } from "@/lib/tracking/dates";

export type StreakSummary = {
  current: number;
  longest: number;
};

/**
 * Ignores invalid and future dates. The current streak ends today when today
 * is complete, otherwise it keeps the run ending yesterday alive.
 */
export function calculateStreaks(
  completeDateKeys: readonly string[],
  todayKey: string,
): StreakSummary {
  const completeDates = new Set(
    completeDateKeys.filter(
      (dateKey) => isDateKey(dateKey) && dateKey <= todayKey,
    ),
  );

  let current = 0;
  const yesterdayKey = addDateKeyDays(todayKey, -1);
  const currentAnchor = completeDates.has(todayKey)
    ? todayKey
    : completeDates.has(yesterdayKey)
      ? yesterdayKey
      : null;

  if (currentAnchor) {
    let cursor = currentAnchor;
    while (completeDates.has(cursor)) {
      current += 1;
      cursor = addDateKeyDays(cursor, -1);
    }
  }

  let longest = 0;
  let run = 0;
  let previous: string | null = null;

  for (const dateKey of [...completeDates].sort()) {
    if (previous && addDateKeyDays(previous, 1) === dateKey) {
      run += 1;
    } else {
      run = 1;
    }

    longest = Math.max(longest, run);
    previous = dateKey;
  }

  return { current, longest };
}
