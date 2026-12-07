import { Pressable, StyleSheet, Text, View } from "react-native";
import React, { Dispatch, FC, SetStateAction } from "react";
import {
  MedicinePatternType,
  MedicineType,
} from "../storage/medicines";
import DropdownPickerBox from "./dropdownPickerBox";
import { useTheme } from "../providers/themeProvider";

export interface MedicationTypeProps {
  type: MedicineType;
  setType: Dispatch<SetStateAction<MedicineType>>;
  patternType: MedicinePatternType;
  setPatternType: Dispatch<SetStateAction<MedicinePatternType>>;
  pattern: number[] | null;
  setPattern: Dispatch<SetStateAction<number[] | null>>;
}

const typesList: MedicineType[] = [
  "pill",
  "liquid",
  "injection",
  "ointment",
  "supplement",
  "other",
];

const patternList: MedicinePatternType[] = [
  "daily",
  "weekly",
  "monthly",
  "asNeeded",
  "yearly",
  "custom",
];

const WEEK_DAYS = [
  { label: "S", value: 0 },
  { label: "M", value: 1 },
  { label: "T", value: 2 },
  { label: "W", value: 3 },
  { label: "T", value: 4 },
  { label: "F", value: 5 },
  { label: "S", value: 6 },
];

const MedicationTypeComponent: FC<MedicationTypeProps> = ({
  type,
  setType,
  patternType,
  setPatternType,
  pattern,
  setPattern,
}) => {
  const { colors } = useTheme();
  const selected = new Set(pattern ?? []);

  const toggleDay = (day: number) => {
    const next = new Set(pattern ?? []);
    if (next.has(day)) next.delete(day);
    else next.add(day);
    setPattern([...next].sort((a, b) => a - b));
  };

  return (
    <View>
      <Text style={[styles.label, { color: colors.text }]}>Medication Type</Text>
      <DropdownPickerBox<MedicineType>
        value={type}
        setValue={setType}
        options={typesList}
      />

      <Text style={[styles.label, { marginTop: 8, color: colors.text }]}>
        Schedule Pattern
      </Text>
      <DropdownPickerBox<MedicinePatternType>
        value={patternType}
        setValue={setPatternType}
        options={patternList}
      />

      {patternType === "weekly" && (
        <View style={styles.weekRow}>
          {WEEK_DAYS.map((d) => {
            const on = selected.has(d.value);
            return (
              <Pressable
                key={d.value}
                onPress={() => toggleDay(d.value)}
                style={[
                  styles.dayChip,
                  {
                    borderColor: colors.border,
                    backgroundColor: on ? colors.secondary : colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    { color: on ? "#fff" : colors.secondary },
                  ]}
                >
                  {d.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {patternType === "monthly" && (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Uses the day-of-month from the start date (
          {(pattern && pattern[0]) || "start day"}).
        </Text>
      )}

      {patternType === "custom" && (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Every {(pattern && pattern[0]) || 2} day(s) from the start date. Set
          interval below in “Custom interval”.
        </Text>
      )}

      {patternType === "asNeeded" && (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          No automatic schedule — take when needed from Home.
        </Text>
      )}
    </View>
  );
};

export default MedicationTypeComponent;

const styles = StyleSheet.create({
  label: {
    fontSize: 18,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 8,
  },
  dayChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: {
    fontWeight: "600",
  },
  hint: {
    fontSize: 13,
    marginBottom: 8,
  },
});
