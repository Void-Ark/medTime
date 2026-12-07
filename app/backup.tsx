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
  TextInput,
  View,
} from "react-native";
import React, { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Entypo from "@expo/vector-icons/Entypo";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { exportBackup, importBackup } from "../storage/backup";
import { syncMedicineNotifications } from "../utils/notifications";
import { clearPin, hasPinSet, setPin } from "../storage/auth";
import { useTheme } from "../providers/themeProvider";

const Backup = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleDarkMode } = useTheme();
  const statusBarHeight =
    Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : insets.top;
  const [busy, setBusy] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinExists, setPinExists] = useState(false);

  useEffect(() => {
    hasPinSet().then(setPinExists);
  }, []);

  const run = async (fn: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(true);
    const result = await fn();
    setBusy(false);
    Alert.alert(result.ok ? "Done" : "Notice", result.message);
    if (result.ok) await syncMedicineNotifications();
  };

  const handleSavePin = async () => {
    if (!/^\d{4,8}$/.test(pinInput)) {
      Alert.alert("Invalid PIN", "Use 4 to 8 digits.");
      return;
    }
    if (pinInput !== pinConfirm) {
      Alert.alert("Mismatch", "PIN confirmation does not match.");
      return;
    }
    const ok = await setPin(pinInput);
    if (ok) {
      setPinExists(true);
      setPinInput("");
      setPinConfirm("");
      Alert.alert(
        "PIN saved",
        "You can unlock with this PIN on the auth screen."
      );
    } else {
      Alert.alert("Error", "Could not save PIN.");
    }
  };

  const handleClearPin = async () => {
    if (!pinExists) {
      Alert.alert("No PIN", "No PIN is currently set.");
      return;
    }
    await clearPin();
    setPinExists(false);
    Alert.alert("PIN cleared");
  };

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
          <Pressable onPress={() => router.back()}>
            <Entypo name="chevron-left" size={36} color="white" />
          </Pressable>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 36 }} />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Appearance
        </Text>
        <View
          style={[
            styles.rowCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowLeft}>
            <MaterialIcons
              name={isDark ? "dark-mode" : "light-mode"}
              size={24}
              color={colors.secondary}
            />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Dark mode
              </Text>
              <Text style={[styles.blurb, { color: colors.textSecondary, marginBottom: 0 }]}>
                {isDark ? "On — easier on the eyes at night" : "Off — light theme"}
              </Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleDarkMode}
            trackColor={{
              false: colors.switchTrackOff,
              true: colors.primary,
            }}
            thumbColor={isDark ? colors.secondary : "#f4f3f4"}
          />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 28 }]}>
          Backup
        </Text>
        <Text style={[styles.blurb, { color: colors.textSecondary }]}>
          Export a JSON backup to move data between devices, or import a
          previous backup. This is local transfer only (no cloud sync).
        </Text>

        <Pressable
          style={[styles.btn, { backgroundColor: colors.secondary }]}
          disabled={busy}
          onPress={() => run(exportBackup)}
        >
          {busy ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.btnText}>Export backup</Text>
          )}
        </Pressable>

        <Pressable
          style={[
            styles.btn,
            styles.btnSecondary,
            {
              backgroundColor: colors.surface,
              borderColor: colors.secondary,
            },
          ]}
          disabled={busy}
          onPress={() => run(importBackup)}
        >
          <Text style={[styles.btnText, { color: colors.secondary }]}>
            Import backup
          </Text>
        </Pressable>

        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 28 }]}>
          Security
        </Text>
        <Text style={[styles.blurb, { color: colors.textSecondary }]}>
          PIN unlock ({pinExists ? "set" : "not set"}) — used when Face ID /
          Touch ID is unavailable.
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
          value={pinInput}
          onChangeText={(t) =>
            setPinInput(t.replace(/[^0-9]/g, "").slice(0, 8))
          }
          placeholder="New PIN (4–8 digits)"
          placeholderTextColor={colors.placeholder}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
        />
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          value={pinConfirm}
          onChangeText={(t) =>
            setPinConfirm(t.replace(/[^0-9]/g, "").slice(0, 8))
          }
          placeholder="Confirm PIN"
          placeholderTextColor={colors.placeholder}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
        />

        <Pressable
          style={[styles.btn, { backgroundColor: colors.secondary }]}
          onPress={handleSavePin}
          disabled={busy}
        >
          <Text style={styles.btnText}>
            {pinExists ? "Update PIN" : "Set PIN"}
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.btn,
            styles.btnSecondary,
            {
              backgroundColor: colors.surface,
              borderColor: colors.secondary,
            },
          ]}
          onPress={handleClearPin}
          disabled={busy}
        >
          <Text style={[styles.btnText, { color: colors.secondary }]}>
            Clear PIN
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
};

export default Backup;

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
  content: { padding: 20, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    paddingRight: 12,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  blurb: { marginBottom: 16, lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    fontSize: 16,
  },
  btn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  btnSecondary: {
    borderWidth: 1,
  },
  btnText: { color: "white", fontSize: 16, fontWeight: "600" },
});
