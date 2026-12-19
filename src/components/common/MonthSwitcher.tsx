import { Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useThemeStore } from "../../store/useThemeStore";
import PressableScale from "./PressableScale";

interface MonthSwitcherProps {
  label: string;
  canGoNext: boolean;
  isAll: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onToggleAll: () => void;
}

export default function MonthSwitcher({
  label,
  canGoNext,
  isAll,
  onPrevious,
  onNext,
  onToggleAll,
}: MonthSwitcherProps) {
  const { colors } = useThemeStore();

  const arrow = (
    icon: "chevron-left" | "chevron-right",
    accessibilityLabel: string,
    disabled: boolean,
    onPress: () => void
  ) => (
    <PressableScale
      scale={0.92}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className="w-11 h-11 items-center justify-center"
      style={{ opacity: disabled ? 0.3 : 1 }}
    >
      <MaterialCommunityIcons name={icon} size={26} color={colors.textPrimary} />
    </PressableScale>
  );

  return (
    <View className="flex-row items-center mt-2">
      {arrow("chevron-left", "Previous month", isAll, onPrevious)}
      <Text
        className="flex-1 text-base font-bold text-center"
        style={{ color: colors.textPrimary }}
        numberOfLines={1}
      >
        {isAll ? "All transactions" : label}
      </Text>
      {arrow("chevron-right", "Next month", isAll || !canGoNext, onNext)}
      <PressableScale
        accessibilityLabel="All months"
        accessibilityState={{ selected: isAll }}
        onPress={onToggleAll}
        hitSlop={8}
        className="px-4 py-1.5 rounded-full ml-2"
        style={{ backgroundColor: isAll ? colors.primary : colors.gray200 }}
      >
        <Text
          className="text-xs font-bold"
          style={{ color: isAll ? colors.textWhite : colors.textSecondary }}
        >
          All
        </Text>
      </PressableScale>
    </View>
  );
}
