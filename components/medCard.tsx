import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from "react-native";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { DoseStatus } from "../utils/schedule";
import { useTheme } from "../providers/themeProvider";

export interface MedCardProps {
  id: string;
  medicine_name: string;
  quantity: string;
  time: Date;
  status: DoseStatus;
  asNeeded?: boolean;
  notes?: string;
  onMarkTaken?: (id: string) => void;
  onSkip?: (id: string) => void;
  onEdit?: (id: string) => void;
  marking?: boolean;
}

export default function MedCard({
  id,
  medicine_name,
  quantity,
  time,
  status,
  asNeeded,
  notes,
  onMarkTaken,
  onSkip,
  onEdit,
  marking,
}: MedCardProps) {
  const { colors } = useTheme();
  const taken = status === "taken";
  const skipped = status === "skipped";
  const missed = status === "missed";

  const bg = taken
    ? colors.cardTaken
    : skipped
      ? colors.cardSkipped
      : missed
        ? colors.cardMissed
        : colors.cardPending;
  const border = taken
    ? "transparent"
    : skipped
      ? colors.textSecondary
      : missed
        ? colors.warning
        : colors.danger;
  const statusColor = taken
    ? colors.success
    : skipped
      ? colors.textSecondary
      : missed
        ? colors.warning
        : colors.danger;
  const statusLabel = taken
    ? "Taken"
    : skipped
      ? "Skipped"
      : missed
        ? "Missed"
        : asNeeded
          ? "As needed"
          : "Due";

  return (
    <Pressable
      onLongPress={() => onEdit?.(id)}
      style={[
        styles.card,
        {
          backgroundColor: bg,
          borderColor: border,
        },
      ]}
    >
      <View style={styles.left}>
        <View style={[styles.iconWrap, { backgroundColor: colors.surface }]}>
          {iconSelector(quantity, taken, statusColor)}
        </View>
        <View style={{ flex: 1 }}>
          <Text
            ellipsizeMode="tail"
            numberOfLines={1}
            style={[styles.name, { color: colors.text }]}
          >
            {medicine_name}
          </Text>
          <Text style={[styles.quantity, { color: colors.text }]}>
            {quantity}
          </Text>
          {!!notes && (
            <Text
              style={[styles.notes, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {notes}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.right}>
        <Text style={{ color: statusColor, fontSize: 15, fontWeight: "600" }}>
          {statusLabel}
        </Text>
        {!asNeeded && (
          <Text style={[styles.time, { color: colors.textSecondary }]}>
            {time.toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </Text>
        )}
        {(status === "pending" || status === "missed") && onMarkTaken && (
          <View style={styles.actions}>
            <Pressable
              onPress={() => onMarkTaken(id)}
              disabled={marking}
              style={[styles.takeButton, { backgroundColor: colors.secondary }]}
            >
              {marking ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Text style={styles.takeButtonText}>Take</Text>
              )}
            </Pressable>
            {onSkip && (
              <Pressable
                onPress={() => onSkip(id)}
                disabled={marking}
                style={[
                  styles.skipButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.textSecondary,
                  },
                ]}
              >
                <Text
                  style={[styles.skipButtonText, { color: colors.textSecondary }]}
                >
                  Skip
                </Text>
              </Pressable>
            )}
          </View>
        )}
        {onEdit && (
          <Pressable onPress={() => onEdit(id)} hitSlop={6}>
            <Text style={[styles.editLink, { color: colors.secondary }]}>
              Edit
            </Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

function iconSelector(quantity: string, taken: boolean, color: string) {
  const q = quantity.toLowerCase();

  if (q.includes("tablet"))
    return <FontAwesome5 name="tablets" size={24} color={color} />;
  if (q.includes("capsule"))
    return <FontAwesome5 name="capsules" size={24} color={color} />;
  if (q.includes("injection"))
    return <FontAwesome5 name="syringe" size={24} color={color} />;
  if (
    q.includes("bottle") ||
    q.includes("tonic") ||
    q.includes("syrup") ||
    q.includes("ml")
  )
    return (
      <MaterialCommunityIcons name="bottle-tonic-plus" size={24} color={color} />
    );
  return <MaterialIcons name="medication" size={24} color={color} />;
}

const styles = StyleSheet.create({
  card: {
    padding: 8,
    borderRadius: 10,
    marginVertical: 5,
    marginHorizontal: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 2,
  },
  left: {
    flexDirection: "row",
    flex: 1,
    alignItems: "center",
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
    margin: 5,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
  },
  quantity: {
    fontSize: 14,
  },
  notes: {
    fontSize: 12,
    marginTop: 2,
  },
  right: {
    justifyContent: "center",
    alignItems: "flex-end",
    marginLeft: 8,
  },
  time: {
    fontSize: 14,
  },
  actions: {
    flexDirection: "row",
    gap: 6,
    marginTop: 6,
  },
  takeButton: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 56,
    alignItems: "center",
  },
  takeButtonText: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  skipButton: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  skipButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  editLink: {
    marginTop: 4,
    fontSize: 12,
  },
});
