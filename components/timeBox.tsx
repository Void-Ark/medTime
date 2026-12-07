import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import React, { Dispatch, SetStateAction, useState } from "react";
import Entypo from "@expo/vector-icons/Entypo";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useTheme } from "../providers/themeProvider";

interface TimeBoxProps {
  time: Date;
  index: number;
  label?: string;
  setTimes: Dispatch<SetStateAction<Date[]>>;
}

const TimeBox: React.FC<TimeBoxProps> = ({
  time,
  index,
  label,
  setTimes,
}) => {
  const { colors } = useTheme();
  const [isVisible, setIsVisible] = useState(false);

  const hour = time.getHours() % 12 || 12;
  const minute = time.getMinutes().toString().padStart(2, "0");
  const ampm = time.getHours() >= 12 ? "PM" : "AM";

  const updateTime = (selectedDate: Date, sortAfter: boolean) => {
    setTimes((prev) => {
      const next = [...prev];
      if (index < 0 || index >= next.length) return prev;
      next[index] = selectedDate;
      if (!sortAfter) return next;
      return next.sort((a, b) => a.getTime() - b.getTime());
    });
  };

  const onChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setIsVisible(false);
      if (event.type === "dismissed" || !selectedDate) return;
      updateTime(selectedDate, true);
      return;
    }

    if (event.type === "dismissed") {
      setIsVisible(false);
      return;
    }
    if (selectedDate) {
      // Don't sort while the spinner is open — sorting reshuffles boxes under the picker.
      updateTime(selectedDate, false);
    }
  };

  const closeIosPicker = () => {
    setIsVisible(false);
    setTimes((prev) =>
      [...prev].sort((a, b) => a.getTime() - b.getTime())
    );
  };

  return (
    <View
      style={[
        styles.box,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <Pressable style={styles.pressable} onPress={() => setIsVisible(true)}>
        <View>
          {!!label && (
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {label}
            </Text>
          )}
          <Text style={[styles.timeText, { color: colors.text }]}>
            {hour}:{minute} {ampm}
          </Text>
        </View>
        <Entypo
          name="edit"
          size={22}
          color={colors.text}
          style={{ paddingHorizontal: 8 }}
        />
      </Pressable>

      {isVisible && Platform.OS === "ios" && (
        <View style={styles.iosPicker}>
          <Pressable onPress={closeIosPicker} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
          <DateTimePicker
            value={time}
            mode="time"
            display="spinner"
            onChange={onChange}
          />
        </View>
      )}

      {isVisible && Platform.OS === "android" && (
        <DateTimePicker
          value={time}
          mode="time"
          display="default"
          onChange={onChange}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    padding: 8,
    margin: 5,
    borderRadius: 8,
    minWidth: "45%",
    flexGrow: 1,
  },
  pressable: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 12,
    marginBottom: 2,
  },
  timeText: {
    fontSize: 18,
  },
  iosPicker: {
    width: "100%",
    marginTop: 8,
  },
  doneBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  doneText: {
    color: "#026e02",
    fontSize: 16,
    fontWeight: "600",
  },
});

export default TimeBox;
