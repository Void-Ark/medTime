import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import React, { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Entypo from "@expo/vector-icons/Entypo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  getMedicines,
  Medicine,
  restockMedicine,
} from "../storage/medicines";
import { syncMedicineNotifications } from "../utils/notifications";
import { useTheme } from "../providers/themeProvider";

const Refills = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const statusBarHeight =
    Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : insets.top;
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  const reload = useCallback(() => {
    getMedicines().then((all) => {
      const list = all
        .filter((m) => !m.isArchived)
        .sort((a, b) => {
          const aLow = a.stockCount <= (a.refillThreshold ?? 5) ? 0 : 1;
          const bLow = b.stockCount <= (b.refillThreshold ?? 5) ? 0 : 1;
          if (aLow !== bLow) return aLow - bLow;
          return a.stockCount - b.stockCount;
        });
      setMedicines(list);
      setAmounts((prev) => {
        const next = { ...prev };
        for (const m of list) {
          if (!next[m.id]) next[m.id] = "30";
        }
        return next;
      });
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const handleRestock = async (medicine: Medicine) => {
    const raw = amounts[medicine.id] ?? "30";
    const add = parseInt(raw, 10);
    if (!Number.isFinite(add) || add <= 0) {
      Alert.alert("Invalid amount", "Enter how many units you added.");
      return;
    }
    const updated = await restockMedicine(medicine.id, add);
    if (updated) {
      Alert.alert(
        "Restocked",
        `${medicine.name} now has ${updated.stockCount} in stock.`
      );
      await syncMedicineNotifications();
      reload();
    } else {
      Alert.alert("Error", "Could not update stock. Please try again.");
    }
  };

  const lowCount = medicines.filter(
    (m) => m.stockCount <= (m.refillThreshold ?? 5)
  ).length;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <LinearGradient colors={colors.headerGradient}>
        <View style={{ height: statusBarHeight }} />
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}>
            <Entypo name="chevron-left" size={36} color="white" />
          </Pressable>
          <Text style={styles.headerTitle}>Refill Tracker</Text>
          <View style={{ width: 36 }} />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {medicines.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No medications yet. Add one from Home to track stock here.
          </Text>
        ) : (
          <>
            <Text style={[styles.summary, { color: colors.textSecondary }]}>
              {lowCount > 0
                ? `${lowCount} medication${lowCount === 1 ? "" : "s"} running low`
                : "All medications are above their refill threshold"}
            </Text>

            {medicines.map((m) => {
              const threshold = m.refillThreshold ?? 5;
              const isLow = m.stockCount <= threshold;
              return (
                <View
                  key={m.id}
                  style={[
                    styles.row,
                    {
                      backgroundColor: colors.surface,
                      borderLeftColor: isLow ? "#f9a600" : colors.secondary,
                    },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <View style={styles.nameRow}>
                      <Text
                        style={[styles.name, { color: colors.text, flex: 1 }]}
                        numberOfLines={1}
                      >
                        {m.name}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: isLow
                              ? "#f9a60033"
                              : `${colors.secondary}22`,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: isLow ? "#c45c00" : colors.secondary,
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        >
                          {isLow ? "LOW" : "OK"}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      {m.dosage}
                    </Text>
                    <Text
                      style={[
                        styles.stock,
                        { color: isLow ? "#c45c00" : colors.text },
                      ]}
                    >
                      {m.stockCount} left
                    </Text>
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      Alert when ≤ {threshold}
                    </Text>
                  </View>

                  <View style={styles.restockCol}>
                    <Text
                      style={[styles.addLabel, { color: colors.textSecondary }]}
                    >
                      Add qty
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: colors.border,
                          color: colors.text,
                        },
                      ]}
                      keyboardType="number-pad"
                      value={amounts[m.id] ?? "30"}
                      onChangeText={(t) =>
                        setAmounts((prev) => ({
                          ...prev,
                          [m.id]: t.replace(/[^0-9]/g, ""),
                        }))
                      }
                      placeholder="30"
                      placeholderTextColor={colors.placeholder}
                    />
                    <Pressable
                      style={styles.restockBtn}
                      onPress={() => handleRestock(m)}
                    >
                      <Text style={styles.restockText}>Restock</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: "/add", params: { id: m.id } })
                      }
                    >
                      <Text
                        style={[styles.editLink, { color: colors.secondary }]}
                      >
                        Edit
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
};

export default Refills;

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
  summary: {
    textAlign: "center",
    marginBottom: 14,
    fontSize: 14,
  },
  empty: { textAlign: "center", marginTop: 40 },
  row: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    borderLeftWidth: 4,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  name: { fontSize: 16, fontWeight: "600" },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  meta: { fontSize: 13, marginTop: 2 },
  stock: { fontWeight: "700", marginTop: 4, fontSize: 15 },
  restockCol: { alignItems: "flex-end", gap: 6 },
  addLabel: { fontSize: 11 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 72,
    textAlign: "center",
  },
  restockBtn: {
    backgroundColor: "#f9a600",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  restockText: { color: "white", fontWeight: "700" },
  editLink: { fontSize: 13 },
});
