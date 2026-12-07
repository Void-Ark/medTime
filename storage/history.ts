import AsyncStorage from "@react-native-async-storage/async-storage";

export interface HistoryEntry {
  id: string;
  medicineId: string;
  medicineName: string;
  dosage: string;
  takenAt: string;
  status: "taken" | "missed" | "skipped";
  doseIndex?: number;
}

const KEY = "medicine_history";

function entryId(
  medicineId: string,
  dateKey: string,
  doseIndex: number,
  status: string
): string {
  return `${medicineId}-${dateKey}-${doseIndex}-${status}`;
}

function dateKeyFrom(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function getHistory(): Promise<HistoryEntry[]> {
  try {
    const stored = await AsyncStorage.getItem(KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error("Error retrieving history", error);
    return [];
  }
}

export async function addHistoryEntry(
  entry: Omit<HistoryEntry, "id"> & { id?: string }
): Promise<boolean> {
  try {
    const history = await getHistory();
    const id =
      entry.id ??
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (history.some((h) => h.id === id)) {
      return true;
    }

    history.unshift({
      ...entry,
      id,
    });
    await AsyncStorage.setItem(KEY, JSON.stringify(history));
    return true;
  } catch (error) {
    console.error("Error saving history", error);
    return false;
  }
}

export async function logDoseEvent(params: {
  medicineId: string;
  medicineName: string;
  dosage: string;
  doseIndex: number;
  status: "taken" | "missed" | "skipped";
  at?: Date;
}): Promise<boolean> {
  const at = params.at ?? new Date();
  return addHistoryEntry({
    id: entryId(
      params.medicineId,
      dateKeyFrom(at),
      params.doseIndex,
      params.status
    ),
    medicineId: params.medicineId,
    medicineName: params.medicineName,
    dosage: params.dosage,
    takenAt: at.toISOString(),
    status: params.status,
    doseIndex: params.doseIndex,
  });
}

export async function replaceAllHistory(
  entries: HistoryEntry[]
): Promise<boolean> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(entries));
    return true;
  } catch (error) {
    console.error("Error replacing history", error);
    return false;
  }
}
