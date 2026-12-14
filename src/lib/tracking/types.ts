export type ActivityDayEntry = {
  dateKey: string;
  trackedSeconds: number;
};

export type TrackedActivity = {
  id: string;
  name: string;
  totalSeconds: number;
  targetSeconds: number | null;
  timerStartedAt: string | null;
  days: ActivityDayEntry[];
  currentStreak: number;
  longestStreak: number;
  color: string;
};

export const ACTIVITY_COLORS = [
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-1)",
  "var(--chart-5)",
] as const;

export function getActivityColor(index: number): string {
  return ACTIVITY_COLORS[index % ACTIVITY_COLORS.length];
}
