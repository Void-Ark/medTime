import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import React, { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import CircularProgress from "../components/circularProgress";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import { QuickActionBox } from "../components/quickActionBox";
import MedCard from "../components/medCard";
import { QUICK_ACTIONS } from "../assets/data";
import {
  getActiveMedicines,
  markDoseTaken,
  resetDailyTakenIfNeeded,
  skipDose,
} from "../storage/medicines";
import { logDoseEvent } from "../storage/history";
import {
  getScheduledNotificationCount,
  notifyLowStockIfNeeded,
  scheduleTestNotification,
  syncMedicineNotifications,
} from "../utils/notifications";
import { buildTodaySchedule, ScheduleDose } from "../utils/schedule";
import { useTheme } from "../providers/themeProvider";

type ScheduleItem = ScheduleDose & { id: string };

function toCardId(dose: ScheduleDose): string {
  return `${dose.medicineId}:${dose.doseIndex}`;
}

const Home = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const statusBarHeight =
    Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : insets.top;

  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const loadMedicines = useCallback(async () => {
    await resetDailyTakenIfNeeded();
    const medicines = await getActiveMedicines();
    const doses = buildTodaySchedule(medicines).map((d) => ({
      ...d,
      id: toCardId(d),
    }));

    // Persist missed logs (idempotent)
    await Promise.all(
      doses
        .filter((d) => d.status === "missed")
        .map((d) =>
          logDoseEvent({
            medicineId: d.medicineId,
            medicineName: d.medicineName,
            dosage: d.dosage,
            doseIndex: d.doseIndex,
            status: "missed",
          })
        )
    );

    setSchedule(doses);
    await syncMedicineNotifications();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMedicines();
    }, [loadMedicines])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMedicines();
    setRefreshing(false);
  };

  const handleNotificationPress = async () => {
    const count = await getScheduledNotificationCount();
    Alert.alert(
      "Reminders",
      count > 0
        ? `${count} reminder(s) scheduled. They will alert even if MedTime is closed.`
        : "No reminders scheduled yet. Add a medication with Reminders on.",
      [
        { text: "History", onPress: () => router.push("/history") },
        {
          text: "Test in 8s",
          onPress: async () => {
            const ok = await scheduleTestNotification(8);
            if (ok) {
              Alert.alert(
                "Test scheduled",
                "Close or leave the app now — a test notification should appear in about 8 seconds."
              );
            } else {
              Alert.alert(
                "Permission needed",
                "Allow notifications for MedTime in system Settings."
              );
            }
          },
        },
        { text: "OK", style: "cancel" },
      ]
    );
  };

  const parseCard = (cardId: string) => {
    const item = schedule.find((s) => s.id === cardId);
    return item;
  };

  const handleMarkTaken = async (cardId: string) => {
    const item = parseCard(cardId);
    if (!item || item.status === "taken") return;

    setMarkingId(cardId);
    const updated = await markDoseTaken(item.medicineId, item.doseIndex);
    if (updated) {
      await logDoseEvent({
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        dosage: item.dosage,
        doseIndex: item.doseIndex,
        status: "taken",
      });
      await notifyLowStockIfNeeded(updated);
      await loadMedicines();
    }
    setMarkingId(null);
  };

  const handleSkip = async (cardId: string) => {
    const item = parseCard(cardId);
    if (!item || item.status === "taken" || item.status === "skipped") return;

    setMarkingId(cardId);
    const updated = await skipDose(item.medicineId, item.doseIndex);
    if (updated) {
      await logDoseEvent({
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        dosage: item.dosage,
        doseIndex: item.doseIndex,
        status: "skipped",
      });
      await loadMedicines();
    }
    setMarkingId(null);
  };

  const handleEdit = (cardId: string) => {
    const item = parseCard(cardId);
    if (!item) return;
    router.push({ pathname: "/add", params: { id: item.medicineId } });
  };

  const actionable = schedule.filter(
    (s) => s.status === "pending" || s.status === "missed"
  );
  const completedDoses = schedule.filter(
    (s) => s.status === "taken" || s.status === "skipped"
  ).length;
  const totalDoses = schedule.length;
  const progress =
    totalDoses === 0 ? 0 : Math.round((completedDoses / totalDoses) * 100);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background, flex: 1 }}
      bounces
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.secondary}
        />
      }
    >
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />
      <LinearGradient colors={colors.headerGradient} style={styles.gradient}>
        <View style={{ height: statusBarHeight }} />
        <View style={styles.topRow}>
          <Text style={{ color: "white", fontSize: 18 }}>Daily Progress</Text>
          <View style={styles.topActions}>
            <Pressable onPress={handleNotificationPress} hitSlop={8}>
              <MaterialIcons
                name="notifications-none"
                size={24}
                color="white"
              />
            </Pressable>
            <Pressable
              onPress={() => router.push("/backup")}
              hitSlop={8}
              accessibilityLabel="Settings"
            >
              <MaterialIcons name="settings" size={24} color="white" />
            </Pressable>
          </View>
        </View>
        <CircularProgress
          progress={progress}
          totalDoses={totalDoses}
          completedDoses={completedDoses}
        />
      </LinearGradient>

      <View style={styles.quickActionsContainer}>
        <Text style={[styles.quickActionsTitle, { color: colors.text }]}>
          Quick Actions
        </Text>
        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map((action) => (
            <View key={action.route} style={{ width: "48%", margin: "1%" }}>
              <QuickActionBox {...action} />
            </View>
          ))}
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: 10, marginBottom: 40 }}>
        <TodaysMedList
          schedule={schedule}
          onMarkTaken={handleMarkTaken}
          onSkip={handleSkip}
          onEdit={handleEdit}
          markingId={markingId}
          remaining={actionable.length}
        />
      </View>
    </ScrollView>
  );
};

const TodaysMedList = ({
  schedule,
  onMarkTaken,
  onSkip,
  onEdit,
  markingId,
  remaining,
}: {
  schedule: ScheduleItem[];
  onMarkTaken: (id: string) => void;
  onSkip: (id: string) => void;
  onEdit: (id: string) => void;
  markingId: string | null;
  remaining: number;
}) => {
  const { colors } = useTheme();

  if (schedule.length === 0) {
    return (
      <View style={{ alignItems: "center", marginTop: 20 }}>
        <FontAwesome6
          name="house-medical-circle-check"
          size={100}
          color={colors.primary}
        />
        <Text style={[styles.emptyText, { color: colors.success }]}>
          No medications scheduled for today.
        </Text>
        <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
          Tap Add Medication to create your first reminder.
        </Text>
      </View>
    );
  }

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 18, color: colors.text }}>
          Today&apos;s Schedule
        </Text>
        <Text style={{ color: colors.secondary }}>
          {schedule.length} doses · {remaining} left
        </Text>
      </View>
      {schedule.map((item) => (
        <MedCard
          key={item.id}
          id={item.id}
          medicine_name={item.medicineName}
          quantity={item.dosage}
          time={item.time}
          status={item.status}
          asNeeded={item.asNeeded}
          notes={item.notes}
          onMarkTaken={onMarkTaken}
          onSkip={onSkip}
          onEdit={onEdit}
          marking={markingId === item.id}
        />
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 10,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  gradient: {
    paddingBottom: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  quickActionsContainer: {
    paddingTop: 15,
    paddingHorizontal: 10,
  },
  quickActionsTitle: {
    fontSize: 20,
    marginLeft: 10,
    marginBottom: 10,
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-evenly",
  },
  emptyText: {
    fontSize: 16,
    marginTop: 10,
    textAlign: "center",
  },
  emptyHint: {
    fontSize: 14,
    marginTop: 6,
    textAlign: "center",
  },
});

export default Home;
