export const parseDurationToSeconds = (value: string): number => {
  const input = value.trim();

  if (!input) {
    throw new Error("Duration is required.");
  }

  // h:mm — minutes must be between 0 and 59.
  const timeMatch = /^(\d+):([0-5]\d)$/.exec(input);
  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);
    return (hours * 60 + minutes) * 60;
  }

  // Decimal hours — allow at most two decimal places.
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) {
    throw new Error("Enter hours as a number or h:mm, such as 9.5 or 9:30.");
  }

  const hours = Number(input);
  if (!Number.isFinite(hours)) {
    throw new Error("Enter a valid duration.");
  }

  return Math.round(hours * 60 * 60);
};

export const formatSecondsAsDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new Error("Seconds must be a finite, non-negative number.");
  }
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  // Show minutes only when non-zero, but always show hours.
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
};

export const getRunningDurationSeconds = (
  startedAt: Date | string,
  now: Date | string = new Date(),
): number => {
  const startMs = new Date(startedAt).getTime();
  const nowMs = new Date(now).getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs)) {
    throw new Error("Start time and current time must be valid dates.");
  }

  // A future start time should not produce a negative elapsed duration.
  return Math.max(0, Math.floor((nowMs - startMs) / 1000));
};

export const getTargetProgress = (
  totalSeconds: number,
  targetSeconds: number,
): number => {
  validateSeconds(totalSeconds, "Total");
  validateSeconds(targetSeconds, "Target");

  if (targetSeconds === 0) {
    throw new Error("Target must be greater than zero.");
  }

  // Return a percentage capped at 100 when the target is reached or exceeded.
  return Math.min(100, (totalSeconds / targetSeconds) * 100);
};

export const getRemainingSeconds = (
  totalSeconds: number,
  targetSeconds: number,
): number => {
  validateSeconds(totalSeconds, "Total");
  validateSeconds(targetSeconds, "Target");

  if (targetSeconds === 0) {
    throw new Error("Target must be greater than zero.");
  }

  return Math.max(0, targetSeconds - totalSeconds);
};

export const validateSeconds = (value: number, label: string): void => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} seconds must be a finite, non-negative number.`);
  }
};
