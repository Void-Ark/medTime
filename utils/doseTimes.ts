import getTimeAsDate from "./getTimeAsDate";

export const MIN_DOSES_PER_DAY = 1;
export const MAX_DOSES_PER_DAY = 8;

/** Common dose-hour presets keyed by times-per-day count. */
const PRESET_HOURS: Record<number, number[]> = {
  1: [8],
  2: [8, 20],
  3: [8, 14, 20],
  4: [8, 12, 16, 20],
  5: [8, 11, 14, 17, 20],
  6: [8, 10, 12, 14, 16, 20],
  7: [8, 10, 12, 14, 16, 18, 20],
  8: [8, 10, 12, 14, 16, 18, 20, 22],
};

export function clampFrequency(value: number): number {
  if (!Number.isFinite(value)) return MIN_DOSES_PER_DAY;
  return Math.min(
    MAX_DOSES_PER_DAY,
    Math.max(MIN_DOSES_PER_DAY, Math.floor(value))
  );
}

export function buildDefaultTimings(count: number): Date[] {
  const n = clampFrequency(count);
  const hours = PRESET_HOURS[n] ?? evenlySpacedHours(n);
  return hours.map((hour) => getTimeAsDate(hour, 0));
}

function evenlySpacedHours(count: number): number[] {
  if (count <= 1) return [8];
  const start = 8;
  const end = 20;
  const step = (end - start) / (count - 1);
  return Array.from({ length: count }, (_, i) =>
    Math.round(start + step * i)
  );
}

/**
 * Resize the timings list to match times-per-day.
 * Keeps existing times when possible; fills extras from presets.
 */
export function syncTimingsToFrequency(
  previous: Date[],
  frequency: number
): Date[] {
  const count = clampFrequency(frequency);
  if (previous.length === count) return previous;

  if (previous.length > count) {
    return [...previous]
      .sort((a, b) => a.getTime() - b.getTime())
      .slice(0, count);
  }

  const defaults = buildDefaultTimings(count);
  const next = [...previous];
  for (let i = previous.length; i < count; i++) {
    next.push(defaults[i] ?? getTimeAsDate(8 + i, 0));
  }
  return next.sort((a, b) => a.getTime() - b.getTime());
}

/** Store dose times as HH:mm (timezone-local). */
export function dateToTimeString(date: Date): string {
  const h = date.getHours().toString().padStart(2, "0");
  const m = date.getMinutes().toString().padStart(2, "0");
  return `${h}:${m}`;
}

/** Parse HH:mm or legacy ISO datetime into today's Date at that clock time. */
export function timingToDate(timing: string, onDay = new Date()): Date {
  const hm = timingToHourMinute(timing);
  const d = new Date(onDay);
  d.setHours(hm.hour, hm.minute, 0, 0);
  return d;
}

export function timingToHourMinute(timing: string): {
  hour: number;
  minute: number;
} {
  const hhmm = /^(\d{1,2}):(\d{2})$/.exec(timing.trim());
  if (hhmm) {
    return {
      hour: Math.min(23, Math.max(0, parseInt(hhmm[1], 10))),
      minute: Math.min(59, Math.max(0, parseInt(hhmm[2], 10))),
    };
  }

  const asDate = new Date(timing);
  if (!Number.isNaN(asDate.getTime())) {
    return { hour: asDate.getHours(), minute: asDate.getMinutes() };
  }

  return { hour: 8, minute: 0 };
}

/** Normalize any stored timing (ISO or HH:mm) to HH:mm. */
export function normalizeTimingString(timing: string): string {
  const { hour, minute } = timingToHourMinute(timing);
  return `${hour.toString().padStart(2, "0")}:${minute
    .toString()
    .padStart(2, "0")}`;
}

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}
