import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import React from "react";
import { useTheme } from "../providers/themeProvider";

export interface DefaultTextInputProps extends TextInputProps {
  title: string;
}

const DefaultTextInput: React.FC<DefaultTextInputProps> = (props) => {
  const { colors } = useTheme();
  const {
    title,
    style,
    placeholder,
    value,
    onChangeText,
    keyboardType,
    ...rest
  } = props;

  return (
    <View style={styles.container}>
      <TextInput
        {...rest}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        style={[
          styles.inputText,
          {
            backgroundColor: colors.inputBackground,
            borderColor: value ? colors.border : colors.danger,
            color: colors.text,
          },
          style,
        ]}
        keyboardType={keyboardType}
        placeholderTextColor={colors.placeholder}
      />
      {value ? (
        <Text
          style={[
            styles.title,
            {
              backgroundColor: colors.background,
              color: colors.text,
            },
          ]}
        >
          {title}
        </Text>
      ) : null}
    </View>
  );
};

export default DefaultTextInput;

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  title: {
    position: "absolute",
    top: -10,
    left: 5,
    paddingHorizontal: 5,
    fontSize: 16,
    fontFamily: "ComicBold",
    borderRadius: 15,
  },
  inputText: {
    padding: 10,
    borderRadius: 10,
    fontSize: 18,
    fontFamily: "ComicBold",
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    borderWidth: 1,
  },
});
