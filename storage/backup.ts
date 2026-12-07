import {
  cacheDirectory,
  writeAsStringAsync,
  readAsStringAsync,
} from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { getHistory, HistoryEntry, replaceAllHistory } from "./history";
import {
  getMedicines,
  Medicine,
  replaceAllMedicines,
} from "./medicines";

export interface MedTimeBackup {
  version: 1;
  exportedAt: string;
  medicines: Medicine[];
  history: HistoryEntry[];
}

export async function buildBackup(): Promise<MedTimeBackup> {
  const [medicines, history] = await Promise.all([
    getMedicines(),
    getHistory(),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    medicines,
    history,
  };
}

export async function exportBackup(): Promise<{ ok: boolean; message: string }> {
  try {
    const backup = await buildBackup();
    if (!cacheDirectory) {
      return { ok: false, message: "Storage is not available." };
    }
    const fileName = `medtime-backup-${backup.exportedAt.slice(0, 10)}.json`;
    const path = `${cacheDirectory}${fileName}`;
    await writeAsStringAsync(path, JSON.stringify(backup, null, 2));

    if (!(await Sharing.isAvailableAsync())) {
      return {
        ok: false,
        message: "Sharing is not available on this device.",
      };
    }

    await Sharing.shareAsync(path, {
      mimeType: "application/json",
      dialogTitle: "Export MedTime backup",
      UTI: "public.json",
    });
    return { ok: true, message: "Backup shared." };
  } catch (error) {
    console.error("Export backup failed", error);
    return { ok: false, message: "Could not export backup." };
  }
}

export async function importBackup(): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["application/json", "public.json", "*/*"],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets?.[0]) {
      return { ok: false, message: "Import cancelled." };
    }

    const uri = result.assets[0].uri;
    const raw = await readAsStringAsync(uri);
    const parsed = JSON.parse(raw) as MedTimeBackup;

    if (
      !parsed ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.medicines) ||
      !Array.isArray(parsed.history)
    ) {
      return { ok: false, message: "Invalid MedTime backup file." };
    }

    await replaceAllMedicines(parsed.medicines);
    await replaceAllHistory(parsed.history);
    return {
      ok: true,
      message: `Restored ${parsed.medicines.length} medicines and ${parsed.history.length} history entries.`,
    };
  } catch (error) {
    console.error("Import backup failed", error);
    return { ok: false, message: "Could not import backup." };
  }
}
