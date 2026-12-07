import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  localDateKey,
  normalizeTimingString,
} from "../utils/doseTimes";

function isWithinDateWindow(medicine: Medicine, day: Date = new Date()): boolean {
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

export type MedicineType =
  | "pill"
  | "liquid"
  | "injection"
  | "ointment"
  | "supplement"
  | "other";

export type MedicinePatternType =
  | "daily"
  | "weekly"
  | "monthly"
  | "asNeeded"
  | "yearly"
  | "custom";

export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: number;
  /** HH:mm strings (legacy ISO accepted and normalized on read). */
  timings: string[];
  startDate: string;
  /** Omit / undefined = ongoing (no end). */
  endDate?: string;
  stockCount: number;
  /** Legacy whole-day flag; kept in sync with per-dose state. */
  taken: boolean;
  /** YYYY-MM-DD for which takenDoseIndices / skippedDoseIndices apply. */
  takenDate?: string;
  takenDoseIndices?: number[];
  skippedDoseIndices?: number[];
  reminder: boolean;
  missedTimes?: string[];
  notes?: string;
  type: MedicineType;
  patternType?: MedicinePatternType;
  pattern?: number[] | null;
  category?: string;
  imageUrl?: string;
  lastTaken?: string;
  nextDose?: string;
  reminderSound?: "default" | "silent";
  isArchived?: boolean;
  refillThreshold?: number;
  createdAt?: string;
  updatedAt?: string;
}

const KEY = "medicines";

function reviveMedicine(raw: Medicine): Medicine {
  const timings = (raw.timings || []).map((t) =>
    normalizeTimingString(
      typeof t === "string" ? t : new Date(t as unknown as Date).toISOString()
    )
  );

  return {
    ...raw,
    timings,
    startDate:
      typeof raw.startDate === "string"
        ? raw.startDate
        : new Date(raw.startDate as unknown as Date).toISOString(),
    endDate: raw.endDate
      ? typeof raw.endDate === "string"
        ? raw.endDate
        : new Date(raw.endDate as unknown as Date).toISOString()
      : undefined,
    takenDoseIndices: raw.takenDoseIndices ?? [],
    skippedDoseIndices: raw.skippedDoseIndices ?? [],
    patternType: raw.patternType ?? "daily",
    refillThreshold: raw.refillThreshold ?? 5,
    reminderSound: raw.reminderSound ?? "default",
  };
}

async function saveAll(medicines: Medicine[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(medicines));
}

export async function addMedicine(newMedicine: Medicine): Promise<boolean> {
  try {
    const medicines = await getMedicines();
    medicines.push(reviveMedicine(newMedicine));
    await saveAll(medicines);
    return true;
  } catch (error) {
    console.error("Error saving medicine", error);
    return false;
  }
}

export async function updateMedicine(
  id: string,
  patch: Partial<Medicine>
): Promise<boolean> {
  try {
    const medicines = await getMedicines();
    const index = medicines.findIndex((m) => m.id === id);
    if (index < 0) return false;

    const merged = reviveMedicine({
      ...medicines[index],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    });

    // Allow clearing optional endDate (ongoing meds)
    if ("endDate" in patch && !patch.endDate) {
      delete merged.endDate;
    }

    medicines[index] = merged;
    await saveAll(medicines);
    return true;
  } catch (error) {
    console.error("Error updating medicine", error);
    return false;
  }
}

export async function getMedicines(): Promise<Medicine[]> {
  try {
    const storedMedicines = await AsyncStorage.getItem(KEY);
    const storedMedicinesJSON: Medicine[] = storedMedicines
      ? JSON.parse(storedMedicines)
      : [];
    return storedMedicinesJSON.map(reviveMedicine);
  } catch (error) {
    console.error("Error retrieving medicines", error);
    return [];
  }
}

export async function getMedicineById(id: string): Promise<Medicine | null> {
  const medicines = await getMedicines();
  return medicines.find((m) => m.id === id) ?? null;
}

export async function getActiveMedicines(
  onDay = new Date()
): Promise<Medicine[]> {
  const medicines = await getMedicines();
  return medicines.filter(
    (medicine) =>
      !medicine.isArchived && isWithinDateWindow(medicine, onDay)
  );
}

export async function removeMedicine(id: string): Promise<boolean> {
  try {
    const medicines = await getMedicines();
    const newMedicines = medicines.filter((medicine) => medicine.id !== id);
    await saveAll(newMedicines);
    return true;
  } catch (error) {
    console.error("Error removing medicine", error);
    return false;
  }
}

export async function archiveMedicine(id: string): Promise<boolean> {
  return updateMedicine(id, { isArchived: true });
}

function withFreshDayState(medicine: Medicine, today = localDateKey()): Medicine {
  if (medicine.takenDate === today) return medicine;
  return {
    ...medicine,
    takenDate: today,
    takenDoseIndices: [],
    skippedDoseIndices: [],
    taken: false,
  };
}

/** Clear stale taken flags when the calendar day changes. */
export async function resetDailyTakenIfNeeded(): Promise<void> {
  try {
    const today = localDateKey();
    const medicines = await getMedicines();
    let changed = false;
    const updated = medicines.map((m) => {
      if (m.takenDate === today) return m;
      changed = true;
      return withFreshDayState(m, today);
    });
    if (changed) await saveAll(updated);
  } catch (error) {
    console.error("Error resetting taken status", error);
  }
}

/** @deprecated Prefer resetDailyTakenIfNeeded — kept for callers. */
export async function resetDailyTaken(): Promise<void> {
  await resetDailyTakenIfNeeded();
}

async function mutateDose(
  id: string,
  doseIndex: number,
  kind: "taken" | "skipped"
): Promise<Medicine | null> {
  const medicines = await getMedicines();
  const index = medicines.findIndex((m) => m.id === id);
  if (index < 0) return null;

  const today = localDateKey();
  let medicine = withFreshDayState(medicines[index], today);
  const taken = new Set(medicine.takenDoseIndices ?? []);
  const skipped = new Set(medicine.skippedDoseIndices ?? []);

  if (kind === "taken") {
    taken.add(doseIndex);
    skipped.delete(doseIndex);
    medicine = {
      ...medicine,
      takenDoseIndices: [...taken],
      skippedDoseIndices: [...skipped],
      lastTaken: new Date().toISOString(),
      stockCount: Math.max(0, (medicine.stockCount ?? 1) - 1),
      updatedAt: new Date().toISOString(),
    };
  } else {
    skipped.add(doseIndex);
    taken.delete(doseIndex);
    medicine = {
      ...medicine,
      takenDoseIndices: [...taken],
      skippedDoseIndices: [...skipped],
      updatedAt: new Date().toISOString(),
    };
  }

  const totalDoses = Math.max(
    1,
    medicine.timings?.length || medicine.frequency || 1
  );
  medicine.taken = (medicine.takenDoseIndices ?? []).length >= totalDoses;

  medicines[index] = medicine;
  await saveAll(medicines);
  return medicine;
}

export async function markDoseTaken(
  id: string,
  doseIndex: number
): Promise<Medicine | null> {
  try {
    return await mutateDose(id, doseIndex, "taken");
  } catch (error) {
    console.error("Error marking dose taken", error);
    return null;
  }
}

export async function skipDose(
  id: string,
  doseIndex: number
): Promise<Medicine | null> {
  try {
    return await mutateDose(id, doseIndex, "skipped");
  } catch (error) {
    console.error("Error skipping dose", error);
    return null;
  }
}

/** Legacy: marks dose 0 as taken (or whole-day for single-dose). */
export async function markAsTaken(id: string): Promise<boolean> {
  const result = await markDoseTaken(id, 0);
  return result != null;
}

export async function restockMedicine(
  id: string,
  addAmount: number
): Promise<Medicine | null> {
  try {
    const medicines = await getMedicines();
    const index = medicines.findIndex((m) => m.id === id);
    if (index < 0) return null;
    const next = {
      ...medicines[index],
      stockCount: Math.max(0, medicines[index].stockCount + Math.max(0, addAmount)),
      updatedAt: new Date().toISOString(),
    };
    medicines[index] = next;
    await saveAll(medicines);
    return next;
  } catch (error) {
    console.error("Error restocking medicine", error);
    return null;
  }
}

export async function setStockCount(
  id: string,
  stockCount: number
): Promise<boolean> {
  return updateMedicine(id, { stockCount: Math.max(0, stockCount) });
}

export async function getLowStockMedicines(): Promise<Medicine[]> {
  const medicines = await getMedicines();
  return medicines.filter((m) => {
    if (m.isArchived) return false;
    const threshold = m.refillThreshold ?? 5;
    return m.stockCount <= threshold;
  });
}

export async function replaceAllMedicines(
  medicines: Medicine[]
): Promise<boolean> {
  try {
    await saveAll(medicines.map(reviveMedicine));
    return true;
  } catch (error) {
    console.error("Error replacing medicines", error);
    return false;
  }
}
