import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import React, { useEffect, useState } from "react";
import {
  addMedicine,
  getMedicineById,
  Medicine,
  MedicinePatternType,
  MedicineType,
  removeMedicine,
  updateMedicine,
} from "../storage/medicines";
import Entypo from "@expo/vector-icons/Entypo";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import DefaultTextInput from "../components/defaultTextInput";
import TimeBox from "../components/timeBox";
import DateBox from "../components/date/dateBox";
import MedicationTypeComponent from "../components/medicationTypeComponent";
import {
  buildDefaultTimings,
  clampFrequency,
  dateToTimeString,
  MAX_DOSES_PER_DAY,
  MIN_DOSES_PER_DAY,
  syncTimingsToFrequency,
  timingToDate,
} from "../utils/doseTimes";
import {
  requestNotificationPermissions,
  syncMedicineNotifications,
} from "../utils/notifications";
import DropdownPickerBox from "../components/dropdownPickerBox";
import { useTheme } from "../providers/themeProvider";

const CATEGORIES = [
  "General",
  "Antibiotic",
  "Painkiller",
  "Vitamin",
  "Chronic",
  "Other",
] as const;

type Category = (typeof CATEGORIES)[number];
type ReminderSound = "default" | "silent";

const MedicationAdd = () => {
  const router = useRouter();
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!editId;
  const { colors, isDark } = useTheme();

  const insets = useSafeAreaInsets();
  const statusBarHeight =
    Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : insets.top;

  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState(1);
  const [frequencyText, setFrequencyText] = useState("1");
  const [timings, setTimings] = useState<Date[]>(() => buildDefaultTimings(1));
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [hasEndDate, setHasEndDate] = useState(false);
  const [stockCount, setStockCount] = useState(30);
  const [refillThreshold, setRefillThreshold] = useState(5);
  const [medType, setMedType] = useState<MedicineType>("pill");
  const [patternType, setPatternType] = useState<MedicinePatternType>("daily");
  const [pattern, setPattern] = useState<number[] | null>(null);
  const [customInterval, setCustomInterval] = useState("2");
  const [category, setCategory] = useState<Category>("General");
  const [notes, setNotes] = useState("");
  const [reminder, setReminder] = useState(true);
  const [reminderSound, setReminderSound] =
    useState<ReminderSound>("default");
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    (async () => {
      const med = await getMedicineById(editId);
      if (cancelled) return;
      if (!med) {
        Alert.alert("Not found", "Medication could not be loaded.");
        router.back();
        return;
      }
      setName(med.name);
      setDosage(med.dosage);
      setFrequency(med.frequency);
      setFrequencyText(String(med.frequency));
      setTimings(
        (med.timings?.length ? med.timings : ["08:00"]).map((t) =>
          timingToDate(t)
        )
      );
      setStartDate(new Date(med.startDate));
      if (med.endDate) {
        setHasEndDate(true);
        setEndDate(new Date(med.endDate));
      } else {
        setHasEndDate(false);
        setEndDate(null);
      }
      setStockCount(med.stockCount);
      setRefillThreshold(med.refillThreshold ?? 5);
      setMedType(med.type);
      setPatternType(med.patternType ?? "daily");
      setPattern(med.pattern ?? null);
      if (med.patternType === "custom" && med.pattern?.[0]) {
        setCustomInterval(String(med.pattern[0]));
      }
      if (med.category && CATEGORIES.includes(med.category as Category)) {
        setCategory(med.category as Category);
      }
      setNotes(med.notes ?? "");
      setReminder(med.reminder);
      setReminderSound(med.reminderSound ?? "default");
      setLoadingEdit(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [editId, router]);

  useEffect(() => {
    if (patternType === "asNeeded") return;
    setTimings((prev) => syncTimingsToFrequency(prev, frequency));
  }, [frequency, patternType]);

  useEffect(() => {
    if (patternType === "custom") {
      const n = Math.max(1, parseInt(customInterval, 10) || 2);
      setPattern([n]);
    } else if (patternType === "monthly") {
      setPattern([startDate.getDate()]);
    } else if (patternType === "yearly") {
      setPattern([startDate.getMonth(), startDate.getDate()]);
    } else if (patternType === "daily" || patternType === "asNeeded") {
      setPattern(null);
    }
  }, [patternType, customInterval, startDate]);

  useEffect(() => {
    if (hasEndDate && endDate && endDate < startDate) {
      setEndDate(startDate);
    }
  }, [startDate, hasEndDate, endDate]);

  const handleFrequencyChange = (text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, "");
    setFrequencyText(digitsOnly);
    if (digitsOnly === "") return;
    const parsed = parseInt(digitsOnly, 10);
    const next = clampFrequency(parsed);
    setFrequency(next);
    if (String(next) !== digitsOnly) {
      setFrequencyText(String(next));
    }
  };

  const handleFrequencyBlur = () => {
    if (!frequencyText) {
      setFrequencyText(String(MIN_DOSES_PER_DAY));
      setFrequency(MIN_DOSES_PER_DAY);
      return;
    }
    const next = clampFrequency(parseInt(frequencyText, 10));
    setFrequency(next);
    setFrequencyText(String(next));
  };

  const buildMedicinePayload = (): Medicine => {
    const now = new Date().toISOString();
    const asNeeded = patternType === "asNeeded";
    const freq = asNeeded ? 1 : clampFrequency(frequency);
    const timingDates = asNeeded
      ? []
      : syncTimingsToFrequency(timings, freq);

    let resolvedPattern = pattern;
    if (patternType === "custom") {
      resolvedPattern = [Math.max(1, parseInt(customInterval, 10) || 2)];
    } else if (patternType === "monthly") {
      resolvedPattern = [startDate.getDate()];
    } else if (patternType === "yearly") {
      resolvedPattern = [startDate.getMonth(), startDate.getDate()];
    } else if (patternType === "weekly") {
      resolvedPattern =
        pattern && pattern.length > 0 ? pattern : [0, 1, 2, 3, 4, 5, 6];
    } else {
      resolvedPattern = null;
    }

    return {
      id: editId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      dosage: dosage.trim(),
      frequency: Math.max(1, timingDates.length || 1),
      timings: timingDates.map(dateToTimeString),
      startDate: startDate.toISOString(),
      endDate: hasEndDate && endDate ? endDate.toISOString() : undefined,
      stockCount: Math.max(0, stockCount || 0),
      taken: false,
      reminder: asNeeded ? false : reminder,
      type: medType,
      patternType,
      pattern: resolvedPattern,
      category,
      notes: notes.trim() || undefined,
      refillThreshold: Math.max(0, refillThreshold),
      reminderSound,
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Missing name", "Please enter a medication name.");
      return;
    }
    if (!dosage.trim()) {
      Alert.alert("Missing dosage", "Please enter a dosage.");
      return;
    }
    if (hasEndDate && endDate && endDate < startDate) {
      Alert.alert("Invalid dates", "End date must be on or after start date.");
      return;
    }
    if (patternType === "weekly" && (!pattern || pattern.length === 0)) {
      Alert.alert("Pick days", "Select at least one day of the week.");
      return;
    }

    if (reminder && patternType !== "asNeeded") {
      const permitted = await requestNotificationPermissions();
      if (!permitted) {
        Alert.alert(
          "Notifications disabled",
          "Enable notifications in Settings so MedTime can remind you when the app is closed."
        );
      }
    }

    setSaving(true);
    const medicine = buildMedicinePayload();

    let ok = false;
    if (isEdit) {
      ok = await updateMedicine(medicine.id, {
        name: medicine.name,
        dosage: medicine.dosage,
        frequency: medicine.frequency,
        timings: medicine.timings,
        startDate: medicine.startDate,
        endDate: medicine.endDate,
        stockCount: medicine.stockCount,
        reminder: medicine.reminder,
        type: medicine.type,
        patternType: medicine.patternType,
        pattern: medicine.pattern,
        category: medicine.category,
        notes: medicine.notes,
        refillThreshold: medicine.refillThreshold,
        reminderSound: medicine.reminderSound,
      });
    } else {
      ok = await addMedicine(medicine);
    }

    if (!ok) {
      setSaving(false);
      Alert.alert(
        "Error",
        isEdit
          ? "Could not update medication."
          : "Could not save medication. Please try again."
      );
      return;
    }

    await syncMedicineNotifications();
    setSaving(false);
    router.replace("/home");
  };

  const handleDelete = () => {
    if (!editId) return;
    Alert.alert(
      "Delete medication?",
      "This removes the medication and its reminders. History is kept.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await removeMedicine(editId);
            await syncMedicineNotifications();
            router.replace("/home");
          },
        },
      ]
    );
  };

  if (loadingEdit) {
    return (
      <View
        style={[
          styles.screen,
          {
            justifyContent: "center",
            backgroundColor: colors.background,
          },
        ]}
      >
        <ActivityIndicator size="large" color={colors.secondary} />
      </View>
    );
  }

  const showDoseTimes = patternType !== "asNeeded";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <LinearGradient colors={colors.headerGradient}>
        <View style={{ width: "100%", height: statusBarHeight }} />
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Entypo
              name="chevron-left"
              size={40}
              color="#ffffff"
              style={{ margin: 10 }}
            />
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>
              {isEdit ? "Edit Medication" : "Add Medication"}
            </Text>
          </View>
          {isEdit && (
            <Pressable onPress={handleDelete} hitSlop={8} style={{ padding: 10 }}>
              <Entypo name="trash" size={24} color="#fff" />
            </Pressable>
          )}
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.form}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      >
        <DefaultTextInput
          title="Medication Name"
          value={name}
          onChangeText={setName}
          placeholder="Medication Name"
        />

        <MedicationTypeComponent
          type={medType}
          setType={setMedType}
          patternType={patternType}
          setPatternType={setPatternType}
          pattern={pattern}
          setPattern={setPattern}
        />

        {patternType === "custom" && (
          <DefaultTextInput
            title="Custom interval (days)"
            value={customInterval}
            onChangeText={(t) =>
              setCustomInterval(t.replace(/[^0-9]/g, "") || "")
            }
            placeholder="Every N days"
            keyboardType="number-pad"
            maxLength={2}
          />
        )}

        <Text style={[styles.sectionLabel, { color: colors.text }]}>
          Category
        </Text>
        <DropdownPickerBox<Category>
          value={category}
          setValue={setCategory as React.Dispatch<React.SetStateAction<Category>>}
          options={[...CATEGORIES]}
        />

        <DefaultTextInput
          title="Dosage"
          value={dosage}
          onChangeText={setDosage}
          keyboardType={
            Platform.OS === "android" ? "visible-password" : "default"
          }
          placeholder="Dosage (e.g. 1 tablet, 5 ml)"
        />

        {showDoseTimes && (
          <>
            <DefaultTextInput
              title="Times per day"
              value={frequencyText}
              onChangeText={handleFrequencyChange}
              onBlur={handleFrequencyBlur}
              placeholder={`Times per day (${MIN_DOSES_PER_DAY}-${MAX_DOSES_PER_DAY})`}
              keyboardType="number-pad"
              maxLength={1}
            />

            <Text style={[styles.sectionLabel, { color: colors.text }]}>
              Dose times ({timings.length} / day)
            </Text>
            <View style={styles.timingsGrid}>
              {timings.map((item, index) => (
                <TimeBox
                  key={`dose-${index}-${timings.length}`}
                  time={item}
                  index={index}
                  label={`Dose ${index + 1}`}
                  setTimes={setTimings}
                />
              ))}
            </View>
          </>
        )}

        <View style={styles.dateRow}>
          <Text style={[styles.dateLabel, { color: colors.text }]}>
            Start Date
          </Text>
          <DateBox date={startDate} setDate={setStartDate} />
        </View>

        <View
          style={[styles.reminderRow, { backgroundColor: colors.surface }]}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.dateLabel, { color: colors.text }]}>
              Has end date
            </Text>
            <Text style={[styles.reminderHint, { color: colors.textSecondary }]}>
              Off = ongoing medication
            </Text>
          </View>
          <Switch
            value={hasEndDate}
            onValueChange={(v) => {
              setHasEndDate(v);
              if (v && !endDate) setEndDate(startDate);
            }}
            trackColor={{
              false: colors.switchTrackOff,
              true: colors.primary,
            }}
            thumbColor={hasEndDate ? colors.secondary : "#f4f3f4"}
          />
        </View>

        {hasEndDate && (
          <View style={styles.dateRow}>
            <Text style={[styles.dateLabel, { color: colors.text }]}>
              End Date
            </Text>
            <DateBox
              date={endDate ?? startDate}
              setDate={(updater) => {
                setEndDate((prev) => {
                  const base = prev ?? startDate;
                  return typeof updater === "function"
                    ? updater(base)
                    : updater;
                });
              }}
              minimumDate={startDate}
            />
          </View>
        )}

        <DefaultTextInput
          title="Total doses in Stock"
          value={stockCount ? stockCount.toString() : ""}
          onChangeText={(e) => {
            const value = parseInt(e, 10);
            if (Number.isNaN(value)) {
              setStockCount(0);
              return;
            }
            setStockCount(Math.max(0, value));
          }}
          placeholder="Total doses in Stock"
          keyboardType="number-pad"
        />

        <DefaultTextInput
          title="Refill alert at"
          value={String(refillThreshold)}
          onChangeText={(e) => {
            const value = parseInt(e, 10);
            if (Number.isNaN(value)) {
              setRefillThreshold(0);
              return;
            }
            setRefillThreshold(Math.max(0, value));
          }}
          placeholder="Alert when stock ≤ this"
          keyboardType="number-pad"
        />

        <DefaultTextInput
          title="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. Take after food"
          multiline
        />

        {patternType !== "asNeeded" && (
          <>
            <View
              style={[styles.reminderRow, { backgroundColor: colors.surface }]}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.dateLabel, { color: colors.text }]}>
                  Reminders
                </Text>
                <Text
                  style={[styles.reminderHint, { color: colors.textSecondary }]}
                >
                  Alert at each dose time, even if MedTime is closed
                </Text>
              </View>
              <Switch
                value={reminder}
                onValueChange={setReminder}
                trackColor={{
                  false: colors.switchTrackOff,
                  true: colors.primary,
                }}
                thumbColor={reminder ? colors.secondary : "#f4f3f4"}
              />
            </View>

            {reminder && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.text }]}>
                  Reminder sound
                </Text>
                <DropdownPickerBox<ReminderSound>
                  value={reminderSound}
                  setValue={
                    setReminderSound as React.Dispatch<
                      React.SetStateAction<ReminderSound>
                    >
                  }
                  options={["default", "silent"]}
                />
              </>
            )}
          </>
        )}

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveButton,
            { backgroundColor: colors.secondary },
            pressed && { opacity: 0.9 },
            saving && { opacity: 0.7 },
          ]}
        >
          {saving ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveButtonText}>
              {isEdit ? "Save Changes" : "Save Medication"}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
};

export default MedicationAdd;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerTitleWrap: {
    flex: 1,
    paddingLeft: 8,
    justifyContent: "center",
  },
  headerTitle: {
    color: "white",
    fontSize: 25,
  },
  form: {
    marginHorizontal: 24,
    marginTop: 8,
  },
  sectionLabel: {
    fontSize: 16,
    marginTop: 8,
    marginBottom: 4,
  },
  timingsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  dateRow: {
    width: "100%",
    flexDirection: "row",
    marginVertical: 10,
    alignItems: "center",
    justifyContent: "space-between",
  },
  dateLabel: {
    fontSize: 18,
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    marginBottom: 4,
    borderRadius: 10,
    padding: 12,
  },
  reminderHint: {
    fontSize: 13,
    marginTop: 4,
  },
  saveButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  saveButtonText: {
    color: "white",
    fontSize: 18,
  },
});
