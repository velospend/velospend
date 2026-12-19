import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";

type ColorKey = "expense" | "income" | "investment" | "transfer";

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon: string;
  /** Theme color used for the icon and label while selected. */
  colorKey: ColorKey;
}

interface SegmentedControlProps<T extends string> {
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}

export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors, isDark } = useThemeStore();
  return (
    <View style={[styles.track, { backgroundColor: colors.gray200 }]}>
      {options.map((option) => {
        const isSelected = option.value === value;
        const color = isSelected ? colors[option.colorKey] : colors.textSecondary;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isSelected }}
            style={({ pressed }) => [
              styles.segment,
              isSelected && {
                backgroundColor: isDark ? colors.gray300 : colors.surface,
                ...SHADOWS.sm,
              },
              pressed && !isSelected && styles.pressed,
            ]}
          >
            <MaterialCommunityIcons name={option.icon as any} size={18} color={color} />
            <Text style={[styles.label, { color }]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", borderRadius: 14, padding: 4, marginTop: 14 },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingVertical: 5,
  },
  pressed: { opacity: 0.5 },
  label: { fontSize: 12, fontWeight: "600", marginTop: 2 },
});
