import { Text, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SHADOWS } from "../../constants";
import { DueItem } from "../../hooks/useRecurring";
import { useMoney } from "../../hooks/useMoney";
import { useThemeStore } from "../../store/useThemeStore";
import { formatDateKey, toDateKey } from "../../utils/recurring";
import PressableScale from "./PressableScale";

interface DueCardProps extends DueItem {
  /** Opens the item itself, to change or delete it. */
  onOpen: () => void;
  onAdd: () => void;
  onEditFirst: () => void;
  onSkip: () => void;
}

/** A recurring item waiting for the user to add or skip it. */
export default function DueCard({ item, dueDate, onOpen, onAdd, onEditFirst, onSkip }: DueCardProps) {
  const money = useMoney();
  const { colors: COLORS } = useThemeStore();
  const color = item.categoryColor ?? COLORS.primary;
  const isToday = dueDate === toDateKey(new Date());

  const button = (label: string, onPress: () => void, filled = false) => (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={`${label} ${item.title}`}
      className="flex-1 rounded-xl items-center justify-center"
      style={{ minHeight: 44, backgroundColor: filled ? COLORS.primary : COLORS.gray200 }}
    >
      <Text
        className="text-sm font-bold"
        style={{ color: filled ? COLORS.textWhite : COLORS.textPrimary }}
      >
        {label}
      </Text>
    </PressableScale>
  );

  return (
    <View
      className="rounded-2xl p-4 mb-3"
      style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
    >
      <TouchableOpacity
        className="flex-row items-center mb-3"
        accessibilityRole="button"
        accessibilityHint="Opens the recurring item"
        activeOpacity={0.6}
        onPress={onOpen}
      >
        <View
          className="w-10 h-10 rounded-full items-center justify-center mr-3"
          style={{ backgroundColor: color + "20" }}
        >
          <MaterialCommunityIcons
            name={(item.categoryIcon ?? "autorenew") as any}
            size={20}
            color={color}
          />
        </View>
        <View className="flex-1 mr-2">
          <Text
            className="text-sm font-semibold"
            style={{ color: COLORS.textPrimary }}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text className="text-xs mt-0.5" style={{ color: COLORS.textSecondary }}>
            {isToday ? "Due today" : `Was due ${formatDateKey(dueDate)}`} · {item.accountName}
          </Text>
        </View>
        <Text
          className="text-sm font-bold"
          style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }}
        >
          {money(item.amount, { currency: item.accountCurrency })}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={18} color={COLORS.textMuted} />
      </TouchableOpacity>
      <View className="flex-row" style={{ gap: 8 }}>
        {button("Skip", onSkip)}
        {button("Edit first", onEditFirst)}
        {button("Add", onAdd, true)}
      </View>
    </View>
  );
}
