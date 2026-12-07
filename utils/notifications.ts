import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import {
  getActiveMedicines,
  getMedicineById,
  markDoseTaken,
  Medicine,
  skipDose,
} from "../storage/medicines";
import { logDoseEvent } from "../storage/history";
import { isWithinDateWindow } from "./schedule";
import { timingToHourMinute } from "./doseTimes";

export const MEDICATION_CHANNEL_ID = "medication-reminders";
export const DOSE_CATEGORY = "dose-actions";
export const ACTION_TAKE = "TAKE";
export const ACTION_SNOOZE = "SNOOZE";
export const ACTION_SKIP = "SKIP";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let androidChannelReady = false;
let categoriesReady = false;

async function ensureAndroidChannelAsync() {
  if (Platform.OS !== "android" || androidChannelReady) return;
  await Notifications.setNotificationChannelAsync(MEDICATION_CHANNEL_ID, {
    name: "Medication Reminders",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#026e02",
    sound: "default",
    lockscreenVisibility:
      Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  androidChannelReady = true;
}

export async function ensureNotificationCategories(): Promise<void> {
  if (categoriesReady) return;
  await Notifications.setNotificationCategoryAsync(DOSE_CATEGORY, [
    {
      identifier: ACTION_TAKE,
      buttonTitle: "Taken",
      options: { opensAppToForeground: false },
    },
    {
      identifier: ACTION_SNOOZE,
      buttonTitle: "Snooze 10m",
      options: { opensAppToForeground: false },
    },
    {
      identifier: ACTION_SKIP,
      buttonTitle: "Skip",
      options: {
        opensAppToForeground: false,
        isDestructive: true,
      },
    },
  ]);
  categoriesReady = true;
}

function contentExtras(sound: "default" | "silent" = "default") {
  return {
    ...(Platform.OS === "android" ? { channelId: MEDICATION_CHANNEL_ID } : {}),
    ...(sound === "silent" ? { sound: false as const } : { sound: true as const }),
  };
}

export async function requestNotificationPermissions(): Promise<boolean> {
  await ensureAndroidChannelAsync();
  await ensureNotificationCategories();

  const current = await Notifications.getPermissionsAsync();
  if (
    current.granted ||
    current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });

  return (
    requested.granted ||
    requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

function isWithinScheduleWindow(medicine: Medicine, now = new Date()): boolean {
  return isWithinDateWindow(medicine, now);
}

async function scheduleDailyDose(
  medicine: Medicine,
  timing: string,
  index: number
): Promise<string | null> {
  const { hour, minute } = timingToHourMinute(timing);

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "MedTime reminder",
        body: `Time to take ${medicine.name} (${medicine.dosage})`,
        data: {
          medicineId: medicine.id,
          doseIndex: index,
          type: "dose",
        },
        categoryIdentifier: DOSE_CATEGORY,
        ...contentExtras(medicine.reminderSound ?? "default"),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
  } catch (error) {
    console.error("Failed to schedule dose notification", error);
    return null;
  }
}

function doseContent(medicine: Medicine, index: number) {
  return {
    title: "MedTime reminder",
    body: `Time to take ${medicine.name} (${medicine.dosage})`,
    data: {
      medicineId: medicine.id,
      doseIndex: index,
      type: "dose",
    },
    categoryIdentifier: DOSE_CATEGORY,
    ...contentExtras(medicine.reminderSound ?? "default"),
  };
}

async function scheduleWeeklyDose(
  medicine: Medicine,
  timing: string,
  index: number,
  weekday: number
): Promise<string | null> {
  const { hour, minute } = timingToHourMinute(timing);
  // Expo: 1=Sunday ... 7=Saturday
  const expoWeekday = weekday + 1;

  try {
    return await Notifications.scheduleNotificationAsync({
      content: doseContent(medicine, index),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: expoWeekday,
        hour,
        minute,
      },
    });
  } catch (error) {
    console.error("Failed to schedule weekly notification", error);
    return null;
  }
}

async function scheduleMonthlyDose(
  medicine: Medicine,
  timing: string,
  index: number,
  day: number
): Promise<string | null> {
  const { hour, minute } = timingToHourMinute(timing);
  try {
    return await Notifications.scheduleNotificationAsync({
      content: doseContent(medicine, index),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day,
        hour,
        minute,
      },
    });
  } catch (error) {
    console.error("Failed to schedule monthly notification", error);
    return null;
  }
}

async function scheduleYearlyDose(
  medicine: Medicine,
  timing: string,
  index: number,
  month: number,
  day: number
): Promise<string | null> {
  const { hour, minute } = timingToHourMinute(timing);
  try {
    return await Notifications.scheduleNotificationAsync({
      content: doseContent(medicine, index),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.YEARLY,
        month,
        day,
        hour,
        minute,
      },
    });
  } catch (error) {
    console.error("Failed to schedule yearly notification", error);
    return null;
  }
}

/** Next custom-interval occurrence at this clock time (DATE trigger). */
async function scheduleNextCustomDose(
  medicine: Medicine,
  timing: string,
  index: number,
  now: Date
): Promise<string | null> {
  const interval = Math.max(1, medicine.pattern?.[0] ?? 2);
  const start = new Date(medicine.startDate);
  start.setHours(0, 0, 0, 0);
  const { hour, minute } = timingToHourMinute(timing);

  for (let offset = 0; offset < 370; offset++) {
    const candidate = new Date(now);
    candidate.setHours(0, 0, 0, 0);
    candidate.setDate(candidate.getDate() + offset);
    const diffDays = Math.round(
      (candidate.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)
    );
    if (diffDays < 0 || diffDays % interval !== 0) continue;

    const fire = new Date(candidate);
    fire.setHours(hour, minute, 0, 0);
    if (fire.getTime() <= now.getTime()) continue;
    if (medicine.endDate && fire > new Date(medicine.endDate)) return null;

    try {
      return await Notifications.scheduleNotificationAsync({
        content: doseContent(medicine, index),
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fire,
        },
      });
    } catch (error) {
      console.error("Failed to schedule custom notification", error);
      return null;
    }
  }
  return null;
}

/**
 * Cancels pending dose reminders and reschedules from storage.
 * Once scheduled, the OS delivers them even if MedTime is closed.
 */
export async function syncMedicineNotifications(): Promise<{
  scheduled: number;
  permissionGranted: boolean;
}> {
  const permissionGranted = await requestNotificationPermissions();
  if (!permissionGranted) {
    return { scheduled: 0, permissionGranted: false };
  }

  await ensureAndroidChannelAsync();
  await ensureNotificationCategories();
  await Notifications.cancelAllScheduledNotificationsAsync();

  const medicines = await getActiveMedicines();
  let scheduled = 0;
  const now = new Date();

  for (const medicine of medicines) {
    if (!medicine.reminder || medicine.isArchived) continue;
    if (!isWithinScheduleWindow(medicine, now)) continue;
    if ((medicine.patternType ?? "daily") === "asNeeded") continue;

    const timings =
      medicine.timings?.length > 0 ? medicine.timings : ["08:00"];

    const patternType = medicine.patternType ?? "daily";

    if (patternType === "weekly") {
      const days =
        medicine.pattern && medicine.pattern.length > 0
          ? medicine.pattern
          : [0, 1, 2, 3, 4, 5, 6];
      for (const weekday of days) {
        for (let i = 0; i < timings.length; i++) {
          const id = await scheduleWeeklyDose(
            medicine,
            timings[i],
            i,
            weekday
          );
          if (id) scheduled += 1;
        }
      }
      continue;
    }

    if (patternType === "monthly") {
      const day = medicine.pattern?.[0] ?? new Date(medicine.startDate).getDate();
      for (let i = 0; i < timings.length; i++) {
        const id = await scheduleMonthlyDose(medicine, timings[i], i, day);
        if (id) scheduled += 1;
      }
      continue;
    }

    if (patternType === "yearly") {
      const start = new Date(medicine.startDate);
      const month = medicine.pattern?.[0] ?? start.getMonth();
      const day = medicine.pattern?.[1] ?? start.getDate();
      for (let i = 0; i < timings.length; i++) {
        const id = await scheduleYearlyDose(
          medicine,
          timings[i],
          i,
          month,
          day
        );
        if (id) scheduled += 1;
      }
      continue;
    }

    if (patternType === "custom") {
      for (let i = 0; i < timings.length; i++) {
        const id = await scheduleNextCustomDose(
          medicine,
          timings[i],
          i,
          now
        );
        if (id) scheduled += 1;
      }
      continue;
    }

    for (let i = 0; i < timings.length; i++) {
      const id = await scheduleDailyDose(medicine, timings[i], i);
      if (id) scheduled += 1;
    }
  }

  return { scheduled, permissionGranted: true };
}

/** One-shot alert when stock drops to/below threshold after marking taken. */
export async function notifyLowStockIfNeeded(
  medicine: Medicine
): Promise<void> {
  const threshold = medicine.refillThreshold ?? 5;
  if (medicine.stockCount > threshold) return;

  const ok = await requestNotificationPermissions();
  if (!ok) return;
  await ensureAndroidChannelAsync();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Refill reminder",
      body: `${medicine.name} is running low (${medicine.stockCount} left).`,
      data: { medicineId: medicine.id, type: "refill" },
      ...contentExtras(),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1,
    },
  });
}

export async function snoozeDoseNotification(
  medicineId: string,
  doseIndex: number,
  minutes = 10
): Promise<boolean> {
  const medicine = await getMedicineById(medicineId);
  if (!medicine) return false;

  const ok = await requestNotificationPermissions();
  if (!ok) return false;
  await ensureAndroidChannelAsync();
  await ensureNotificationCategories();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "MedTime snooze",
      body: `Reminder: take ${medicine.name} (${medicine.dosage})`,
      data: { medicineId, doseIndex, type: "dose" },
      categoryIdentifier: DOSE_CATEGORY,
      ...contentExtras(medicine.reminderSound ?? "default"),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(60, minutes * 60),
    },
  });
  return true;
}

export async function handleNotificationResponse(
  response: Notifications.NotificationResponse
): Promise<void> {
  const data = response.notification.request.content.data as {
    medicineId?: string;
    doseIndex?: number;
    type?: string;
  };
  if (!data?.medicineId || data.type !== "dose") return;

  const doseIndex = typeof data.doseIndex === "number" ? data.doseIndex : 0;
  const action = response.actionIdentifier;
  const medicine = await getMedicineById(data.medicineId);
  if (!medicine) return;

  if (
    action === ACTION_TAKE ||
    action === Notifications.DEFAULT_ACTION_IDENTIFIER
  ) {
    // Default tap opens app; only auto-mark on explicit TAKE
    if (action === ACTION_TAKE) {
      const updated = await markDoseTaken(data.medicineId, doseIndex);
      if (updated) {
        await logDoseEvent({
          medicineId: medicine.id,
          medicineName: medicine.name,
          dosage: medicine.dosage,
          doseIndex,
          status: "taken",
        });
        await notifyLowStockIfNeeded(updated);
      }
    }
    return;
  }

  if (action === ACTION_SNOOZE) {
    await snoozeDoseNotification(data.medicineId, doseIndex, 10);
    return;
  }

  if (action === ACTION_SKIP) {
    await skipDose(data.medicineId, doseIndex);
    await logDoseEvent({
      medicineId: medicine.id,
      medicineName: medicine.name,
      dosage: medicine.dosage,
      doseIndex,
      status: "skipped",
    });
  }
}

/** Fires in a few seconds so you can verify closed-app delivery. */
export async function scheduleTestNotification(
  seconds = 8
): Promise<boolean> {
  const ok = await requestNotificationPermissions();
  if (!ok) return false;
  await ensureAndroidChannelAsync();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "MedTime test",
      body: "Notifications work even when the app is closed.",
      ...contentExtras(),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
    },
  });
  return true;
}

export async function getScheduledNotificationCount(): Promise<number> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.length;
}
