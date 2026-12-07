import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import React, { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Entypo from "@expo/vector-icons/Entypo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getMedicines, Medicine } from "../storage/medicines";
import { isMedicineDueOnDate } from "../utils/schedule";
import { timingToDate } from "../utils/doseTimes";
import { useTheme } from "../providers/themeProvider";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const H_PADDING = 16;
const CARD_PADDING = 12;

const Calendar = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const statusBarHeight =
    Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : insets.top;

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [selected, setSelected] = useState(new Date());

  const cellSize = useMemo(() => {
    const usable =
      windowWidth - H_PADDING * 2 - CARD_PADDING * 2;
    return Math.floor(usable / 7);
  }, [windowWidth]);

  useFocusEffect(
    useCallback(() => {
      getMedicines().then((all) =>
        setMedicines(all.filter((m) => !m.isArchived))
      );
    }, [])
  );

  const weeks = useMemo(() => {
    const year = selected.getFullYear();
    const month = selected.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);

    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [selected]);

  const selectedDayMeds = useMemo(() => {
    return medicines.filter((m) => isMedicineDueOnDate(m, selected));
  }, [medicines, selected]);

  const daysWithMeds = useMemo(() => {
    const year = selected.getFullYear();
    const month = selected.getMonth();
    const set = new Set<number>();
    for (const week of weeks) {
      for (const day of week) {
        if (day == null) continue;
        const date = new Date(year, month, day, 12);
        if (medicines.some((m) => isMedicineDueOnDate(m, date))) {
          set.add(day);
        }
      }
    }
    return set;
  }, [medicines, weeks, selected]);

  const today = new Date();
  const isSameMonth =
    today.getFullYear() === selected.getFullYear() &&
    today.getMonth() === selected.getMonth();

  const shiftMonth = (delta: number) => {
    setSelected((prev) => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + delta, 1);
      return next;
    });
  };

  // Keep selection marker clearly circular on Android
  const circleSize = Math.min(36, Math.max(28, cellSize - 10));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />
      <LinearGradient colors={colors.headerGradient}>
        <View style={{ height: statusBarHeight }} />
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Entypo name="chevron-left" size={36} color="white" />
          </Pressable>
          <Text style={styles.headerTitle}>Calendar</Text>
          <View style={{ width: 36 }} />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: H_PADDING, paddingBottom: 40 },
        ]}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              padding: CARD_PADDING,
            },
          ]}
        >
          <View style={styles.monthNav}>
            <Pressable
              onPress={() => shiftMonth(-1)}
              hitSlop={10}
              style={[
                styles.navBtn,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Entypo name="chevron-left" size={22} color={colors.secondary} />
            </Pressable>
            <Text style={[styles.monthLabel, { color: colors.text }]}>
              {selected.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </Text>
            <Pressable
              onPress={() => shiftMonth(1)}
              hitSlop={10}
              style={[
                styles.navBtn,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Entypo name="chevron-right" size={22} color={colors.secondary} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((d) => (
              <View key={d} style={[styles.cell, { width: cellSize }]}>
                <Text
                  style={[styles.weekday, { color: colors.textSecondary }]}
                >
                  {d}
                </Text>
              </View>
            ))}
          </View>

          {weeks.map((week, wi) => (
            <View key={`week-${wi}`} style={styles.weekRow}>
              {week.map((day, di) => {
                if (day == null) {
                  return (
                    <View
                      key={`e-${wi}-${di}`}
                      style={[styles.cell, { width: cellSize, height: cellSize }]}
                    />
                  );
                }

                const isSelected = day === selected.getDate();
                const isToday = isSameMonth && day === today.getDate();
                const hasMeds = daysWithMeds.has(day);

                return (
                  <Pressable
                    key={day}
                    style={[styles.cell, { width: cellSize, height: cellSize }]}
                    android_ripple={{
                      color: "rgba(2, 110, 2, 0.25)",
                      borderless: true,
                      radius: circleSize / 2 + 4,
                    }}
                    onPress={() =>
                      setSelected(
                        new Date(
                          selected.getFullYear(),
                          selected.getMonth(),
                          day
                        )
                      )
                    }
                  >
                    <View
                      collapsable={false}
                      style={[
                        styles.dayCircle,
                        {
                          width: circleSize,
                          height: circleSize,
                          borderRadius: circleSize / 2,
                          overflow: "hidden",
                          alignSelf: "center",
                        },
                        isSelected
                          ? { backgroundColor: colors.secondary }
                          : isToday
                            ? {
                                backgroundColor: "transparent",
                                borderWidth: 2,
                                borderColor: colors.secondary,
                              }
                            : { backgroundColor: "transparent" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          {
                            color: isSelected ? "#ffffff" : colors.text,
                            fontWeight: isSelected || isToday ? "700" : "400",
                          },
                        ]}
                      >
                        {day}
                      </Text>
                    </View>
                    {hasMeds && (
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: isSelected
                              ? colors.secondary
                              : colors.primary,
                          },
                        ]}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Meds on{" "}
          {selected.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </Text>

        {selectedDayMeds.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.empty, { color: colors.textSecondary }]}>
              No medications scheduled for this day.
            </Text>
          </View>
        ) : (
          selectedDayMeds.map((m) => {
            const times =
              m.patternType === "asNeeded"
                ? "As needed"
                : (m.timings ?? [])
                    .map((t) =>
                      timingToDate(t, selected).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    )
                    .join(", ");
            return (
              <Pressable
                key={m.id}
                style={[
                  styles.medRow,
                  {
                    backgroundColor: colors.surface,
                    borderLeftColor: colors.secondary,
                  },
                ]}
                onPress={() =>
                  router.push({ pathname: "/add", params: { id: m.id } })
                }
              >
                <Text style={[styles.medName, { color: colors.text }]}>
                  {m.name}
                </Text>
                <Text style={[styles.medMeta, { color: colors.textSecondary }]}>
                  {m.dosage} · {m.patternType ?? "daily"} · {times}
                </Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

export default Calendar;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  headerTitle: { color: "white", fontSize: 22 },
  content: { paddingTop: 16 },
  card: {
    borderRadius: 16,
  },
  monthNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabel: { fontSize: 18, fontWeight: "600" },
  weekRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  cell: {
    alignItems: "center",
    justifyContent: "center",
  },
  weekday: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  dayCircle: {
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: { fontSize: 15, textAlign: "center" },
  dot: {
    position: "absolute",
    bottom: 3,
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 20,
    marginBottom: 10,
  },
  emptyBox: {
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
  },
  empty: { textAlign: "center" },
  medRow: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  medName: { fontSize: 16, fontWeight: "600" },
  medMeta: { marginTop: 4, fontSize: 13 },
});
