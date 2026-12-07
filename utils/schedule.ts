import { Medicine, MedicinePatternType } from "../storage/medicines";
import { localDateKey, timingToDate } from "./doseTimes";

export function isWithinDateWindow(
  medicine: Medicine,
  day: Date = new Date()
): boolean {
  const start = new Date(medicine.startDate);
  start.setHours(0, 0, 0, 0);
  const probe = new Date(day);
  probe.setHours(12, 0, 0, 0);
  if (probe < start) return false;

  if (medicine.endDate) {
    const end = new Date(medicine.endDate);
    end.setHours(23, 59, 59, 999);
    if (probe > end) return false;
  }

  return true;
}

/**
 * Whether a medicine is scheduled on a given calendar day.
 * asNeeded meds are always "available" within the date window.
 */
export function isMedicineDueOnDate(
  medicine: Medicine,
  day: Date = new Date()
): boolean {
  if (medicine.isArchived) return false;
  if (!isWithinDateWindow(medicine, day)) return false;

  const patternType: MedicinePatternType = medicine.patternType ?? "daily";
  const pattern = medicine.pattern ?? [];

  switch (patternType) {
    case "daily":
      return true;
    case "asNeeded":
      return true;
    case "weekly":
      return pattern.length === 0 || pattern.includes(day.getDay());
    case "monthly":
      return pattern.length === 0 || pattern.includes(day.getDate());
    case "yearly": {
      // pattern: [month 0-11, day 1-31] or empty = anniversary of startDate
      if (pattern.length >= 2) {
        return day.getMonth() === pattern[0] && day.getDate() === pattern[1];
      }
      const start = new Date(medicine.startDate);
      return (
        day.getMonth() === start.getMonth() && day.getDate() === start.getDate()
      );
    }
    case "custom": {
      // pattern[0] = interval in days (default 2)
      const interval = Math.max(1, pattern[0] ?? 2);
      const start = new Date(medicine.startDate);
      start.setHours(0, 0, 0, 0);
      const probe = new Date(day);
      probe.setHours(0, 0, 0, 0);
      const diffDays = Math.round(
        (probe.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)
      );
      return diffDays >= 0 && diffDays % interval === 0;
    }
    default:
      return true;
  }
}

export type DoseStatus = "pending" | "taken" | "skipped" | "missed";

export interface ScheduleDose {
  medicineId: string;
  medicineName: string;
  dosage: string;
  doseIndex: number;
  time: Date;
  status: DoseStatus;
  asNeeded: boolean;
  notes?: string;
}

function doseStatusFor(
  medicine: Medicine,
  doseIndex: number,
  time: Date,
  now: Date
): DoseStatus {
  const today = localDateKey(now);
  const takenDate = medicine.takenDate;
  const taken =
    takenDate === today && (medicine.takenDoseIndices ?? []).includes(doseIndex);
  if (taken) return "taken";

  const skipped =
    takenDate === today &&
    (medicine.skippedDoseIndices ?? []).includes(doseIndex);
  if (skipped) return "skipped";

  // Grace: 15 minutes after scheduled time before counting as missed
  if (time.getTime() + 15 * 60 * 1000 < now.getTime()) {
    return "missed";
  }

  return "pending";
}

/** Build today's dose cards for active medicines due today. */
export function buildTodaySchedule(
  medicines: Medicine[],
  now = new Date()
): ScheduleDose[] {
  const doses: ScheduleDose[] = [];

  for (const medicine of medicines) {
    if (!isMedicineDueOnDate(medicine, now)) continue;

    const asNeeded = (medicine.patternType ?? "daily") === "asNeeded";
    const timings =
      medicine.timings?.length > 0
        ? medicine.timings
        : asNeeded
          ? []
          : ["08:00"];

    if (asNeeded && timings.length === 0) {
      doses.push({
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosage: medicine.dosage,
        doseIndex: 0,
        time: now,
        status: doseStatusFor(medicine, 0, now, now),
        asNeeded: true,
        notes: medicine.notes,
      });
      continue;
    }

    timings.forEach((timing, doseIndex) => {
      const time = timingToDate(timing, now);
      doses.push({
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosage: medicine.dosage,
        doseIndex,
        time,
        status: doseStatusFor(medicine, doseIndex, time, now),
        asNeeded,
        notes: medicine.notes,
      });
    });
  }

  return doses.sort((a, b) => {
    if (a.asNeeded !== b.asNeeded) return a.asNeeded ? 1 : -1;
    return a.time.getTime() - b.time.getTime();
  });
}
