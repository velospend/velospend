import DateTimePicker from "@react-native-community/datetimepicker";
import { ComponentProps } from "react";
import { useThemeStore } from "../../store/useThemeStore";

/** iOS colors the picker by the phone's theme, so pass on the app's own choice. */
export default function DatePicker(props: ComponentProps<typeof DateTimePicker>) {
  const { isDark } = useThemeStore();
  return <DateTimePicker {...props} themeVariant={isDark ? "dark" : "light"} />;
}
