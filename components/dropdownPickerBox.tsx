import React, { Dispatch, SetStateAction, useState } from "react";
import DropDownPicker from "react-native-dropdown-picker";
import capitalize from "../utils/capitalize";
import { useTheme } from "../providers/themeProvider";

interface DropDownPickerBoxProps<T extends string> {
  value: T | null;
  setValue: Dispatch<SetStateAction<T>>;
  options: T[];
  placeholder?: string;
}

interface PickerItem<T extends string> {
  label: string;
  value: T;
}

export default function DropdownPickerBox<T extends string>({
  value,
  setValue,
  options,
  placeholder = "Select an option",
}: DropDownPickerBoxProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const [items, setItems] = useState<PickerItem<T>[]>(
    options.map((option) => ({
      label: capitalize(option),
      value: option,
    }))
  );

  return (
    <DropDownPicker
      open={open}
      value={value}
      items={items}
      setOpen={setOpen}
      setValue={setValue as any}
      setItems={setItems}
      placeholder={placeholder}
      listMode="SCROLLVIEW"
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        nestedScrollEnabled: true,
      }}
      zIndex={3000}
      zIndexInverse={1000}
      style={{
        marginVertical: 10,
        borderColor: colors.border,
        backgroundColor: colors.inputBackground,
      }}
      textStyle={{
        fontSize: 16,
        color: colors.text,
      }}
      dropDownContainerStyle={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
      }}
      placeholderStyle={{ color: colors.placeholder }}
      arrowIconStyle={{ tintColor: colors.text } as any}
      tickIconStyle={{ tintColor: colors.secondary } as any}
    />
  );
}
