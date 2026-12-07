import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import React, { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Entypo from "@expo/vector-icons/Entypo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getHistory, HistoryEntry } from "../storage/history";
import { useTheme } from "../providers/themeProvider";

const History = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const statusBarHeight =
    Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : insets.top;
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  useFocusEffect(
    useCallback(() => {
      getHistory().then(setEntries);
    }, [])
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <LinearGradient colors={colors.headerGradient}>
        <View style={{ height: statusBarHeight }} />
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}>
            <Entypo name="chevron-left" size={36} color="white" />
          </Pressable>
          <Text style={styles.headerTitle}>History Log</Text>
          <View style={{ width: 36 }} />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {entries.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No history yet. Mark a dose as taken from the home screen.
          </Text>
        ) : (
          entries.map((entry) => {
            const takenAt = new Date(entry.takenAt);
            const statusColor =
              entry.status === "missed"
                ? colors.warning
                : entry.status === "skipped"
                  ? colors.textSecondary
                  : colors.secondary;
            return (
              <View
                key={entry.id}
                style={[styles.row, { backgroundColor: colors.surface }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>
                    {entry.medicineName}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {entry.dosage}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.status, { color: statusColor }]}>
                    {entry.status}
                    {typeof entry.doseIndex === "number"
                      ? ` · dose ${entry.doseIndex + 1}`
                      : ""}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {takenAt.toLocaleDateString()}{" "}
                    {takenAt.toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

export default History;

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
  content: { padding: 16, paddingBottom: 40 },
  empty: { textAlign: "center", marginTop: 40 },
  row: {
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  name: { fontSize: 16, fontWeight: "600" },
  meta: { fontSize: 13, marginTop: 2 },
  status: { fontWeight: "700", textTransform: "capitalize" },
});
