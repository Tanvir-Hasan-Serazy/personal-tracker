const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

export function assertTimeZone(timeZone: string): void {
  getDateFormatter(timeZone);
}

/**
 * The application timezone is the single source of truth for local dates.
 * UTC keeps local development deterministic when APP_TIMEZONE is omitted.
 */
export function getAppTimeZone(): string {
  const timeZone = process.env.APP_TIMEZONE?.trim() || "UTC";
  assertTimeZone(timeZone);
  return timeZone;
}

export function isDateKey(value: string): boolean {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function getDateKey(
  value: Date | string | number,
  timeZone: string,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error("A valid date is required to derive a calendar date.");
  }

  const parts = getDateFormatter(timeZone).formatToParts(date);
  let year = "";
  let month = "";
  let day = "";

  for (const part of parts) {
    if (part.type === "year") year = part.value;
    if (part.type === "month") month = part.value;
    if (part.type === "day") day = part.value;
  }

  if (!year || !month || !day) {
    throw new Error("Could not format the date for the application timezone.");
  }

  return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function dateKeyFromUtcDate(value: Date): string {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
}

export function utcDateFromDateKey(dateKey: string): Date {
  if (!isDateKey(dateKey)) {
    throw new Error(`Invalid calendar date: ${dateKey}`);
  }

  return new Date(`${dateKey}T00:00:00.000Z`);
}

export function addDateKeyDays(dateKey: string, days: number): string {
  const date = utcDateFromDateKey(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return dateKeyFromUtcDate(date);
}

export function getTodayDateKey(
  now: Date | string | number = new Date(),
  timeZone: string = getAppTimeZone(),
): string {
  return getDateKey(now, timeZone);
}

export function getRecentDateKeys(
  todayKey: string = getTodayDateKey(),
  count = 7,
): string[] {
  if (!isDateKey(todayKey)) {
    throw new Error(`Invalid calendar date: ${todayKey}`);
  }
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("Count must be a positive integer.");
  }

  return Array.from({ length: count }, (_, offset) =>
    addDateKeyDays(todayKey, -offset),
  );
}

export function isFutureDateKey(
  dateKey: string,
  todayKey: string = getTodayDateKey(),
): boolean {
  if (!isDateKey(dateKey)) {
    throw new Error(`Invalid calendar date: ${dateKey}`);
  }
  if (!isDateKey(todayKey)) {
    throw new Error(`Invalid calendar date: ${todayKey}`);
  }

  return dateKey > todayKey;
}

export function getMonthKey(dateKey: string): string {
  if (!isDateKey(dateKey)) {
    throw new Error(`Invalid calendar date: ${dateKey}`);
  }
  return dateKey.slice(0, 7);
}

export function addMonthKey(monthKey: string, months: number): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error(`Invalid calendar month: ${monthKey}`);
  }

  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const date = new Date(Date.UTC(year, month - 1 + months, 1));

  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthLabel(monthKey: string): string {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatDateKeyLabel(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDateFromDateKey(dateKey));
}

export type LocalDaySegment = {
  dateKey: string;
  seconds: number;
};

/**
 * Finds the first whole second after `startSecond` whose local calendar date
 * differs from the start date, or `endSecond` when the range stays on one date.
 */
function findNextLocalDayBoundarySecond(
  startSecond: number,
  endSecond: number,
  timeZone: string,
): number {
  const startKey = getDateKey(startSecond * 1000, timeZone);
  const endKey = getDateKey(endSecond * 1000, timeZone);

  if (startKey === endKey) return endSecond;

  let low = startSecond + 1;
  let high = endSecond;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const middleKey = getDateKey(middle * 1000, timeZone);

    if (middleKey === startKey) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
}

/**
 * Splits a timer interval into local calendar days using `timeZone`. The sum of
 * segment seconds always equals the whole elapsed seconds committed to totals.
 */
export function splitSecondsByLocalDay(
  startedAt: Date | string,
  endedAt: Date | string,
  timeZone: string,
): LocalDaySegment[] {
  const startMs = new Date(startedAt).getTime();
  const endMs = new Date(endedAt).getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    throw new Error("Start and end times must be valid dates.");
  }
  if (endMs <= startMs) return [];

  const totalSeconds = Math.floor((endMs - startMs) / 1000);
  if (totalSeconds === 0) return [];

  const startSecond = Math.floor(startMs / 1000);
  const endSecond = startSecond + totalSeconds;
  const segments: LocalDaySegment[] = [];
  let cursor = startSecond;

  while (cursor < endSecond) {
    const dateKey = getDateKey(cursor * 1000, timeZone);
    const boundary = findNextLocalDayBoundarySecond(
      cursor,
      endSecond,
      timeZone,
    );
    const segmentEnd = Math.max(cursor + 1, boundary);
    const seconds = segmentEnd - cursor;
    const previous = segments.at(-1);

    if (previous?.dateKey === dateKey) {
      previous.seconds += seconds;
    } else {
      segments.push({ dateKey, seconds });
    }

    cursor = segmentEnd;
  }

  return segments;
}
