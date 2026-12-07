import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import React, { useState } from "react";
import Entypo from "@expo/vector-icons/Entypo";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useTheme } from "../../providers/themeProvider";

export interface dateBoxProps {
  date: Date;
  setDate: React.Dispatch<React.SetStateAction<Date>>;
  minimumDate?: Date;
}

const DateBox: React.FC<dateBoxProps> = ({ date, setDate, minimumDate }) => {
  const { colors } = useTheme();
  const [isVisible, setIsVisible] = useState(false);

  const onChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setIsVisible(false);
    }
    if (event.type === "dismissed") {
      setIsVisible(false);
      return;
    }
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  return (
    <View>
      <Pressable
        onPress={() => setIsVisible(true)}
        style={[
          styles.pressable,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.dateText, { color: colors.text }]}>
          {date.toLocaleDateString("en-GB")}
        </Text>
        <Entypo
          name="edit"
          size={24}
          color={colors.text}
          style={{ marginLeft: 5 }}
        />
      </Pressable>

      {isVisible && Platform.OS === "ios" && (
        <View style={styles.iosPicker}>
          <Pressable onPress={() => setIsVisible(false)} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
          <DateTimePicker
            value={date}
            mode="date"
            display="spinner"
            minimumDate={minimumDate}
            onChange={onChange}
          />
        </View>
      )}

      {isVisible && Platform.OS === "android" && (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          onChange={onChange}
        />
      )}
    </View>
  );
};

export default DateBox;

const styles = StyleSheet.create({
  pressable: {
    paddingHorizontal: 15,
    paddingVertical: 5,
    borderRadius: 5,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  dateText: {
    fontSize: 18,
  },
  iosPicker: {
    marginTop: 8,
    borderRadius: 8,
  },
  doneBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  doneText: {
    color: "#026e02",
    fontSize: 16,
    fontWeight: "600",
  },
});
