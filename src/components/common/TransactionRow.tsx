import { Text, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMoney } from "../../hooks/useMoney";
import { useThemeStore } from "../../store/useThemeStore";
import { TransactionWithMeta } from "../../types";

interface TransactionRowProps {
  transaction: TransactionWithMeta;
  isLast: boolean;
  onPress: () => void;
  /** Set while choosing several: shows a tick instead of the icon. */
  selected?: boolean;
}

export default function TransactionRow({
  transaction,
  isLast,
  onPress,
  selected,
}: TransactionRowProps) {
  const money = useMoney();
  const { colors: COLORS } = useThemeStore();

  const typeColors: Record<string, string> = {
    income: COLORS.income,
    expense: COLORS.expense,
    investment: COLORS.investment,
    self_transfer: COLORS.transfer,
  };

  const typeIcons: Record<string, string> = {
    income: "arrow-down-circle",
    expense: "arrow-up-circle",
    investment: "trending-up",
    self_transfer: "swap-horizontal",
  };

  const color = transaction.categoryColor || typeColors[transaction.type] || COLORS.primary;
  const icon = transaction.categoryIcon || typeIcons[transaction.type] || "circle";
  const isIncome = transaction.type === "income";

  return (
    <TouchableOpacity
      accessibilityRole={selected === undefined ? "button" : "checkbox"}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      className="flex-row items-center px-4 py-3"
      style={{
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: COLORS.border,
      }}
    >
      <View
        className="w-10 h-10 rounded-full items-center justify-center mr-3"
        style={{ backgroundColor: selected === undefined ? color + "20" : "transparent" }}
      >
        {selected === undefined ? (
          <MaterialCommunityIcons name={icon as any} size={20} color={color} />
        ) : (
          <MaterialCommunityIcons
            name={selected ? "check-circle" : "checkbox-blank-circle-outline"}
            size={24}
            color={selected ? COLORS.link : COLORS.gray400}
          />
        )}
      </View>
      <View className="flex-1">
  <Text
    className="text-sm font-semibold"
    style={{ color: COLORS.textPrimary }}
    numberOfLines={1}
  >
    {transaction.type === "self_transfer"
      ? "Transfer"
      : transaction.categoryName || transaction.type}
  </Text>
  {transaction.note && (
    <Text
      className="text-xs"
      style={{ color: COLORS.textSecondary }}
      numberOfLines={1}
    >
      {transaction.note}
    </Text>
  )}
  <Text className="text-xs mt-0.5" style={{ color: COLORS.textMuted }}>
    {transaction.accountName} · {new Date(transaction.dateTime).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}
  </Text>
</View>
      <Text
        className="text-sm font-bold"
        style={{ color: isIncome ? COLORS.income : COLORS.expense, fontVariant: ["tabular-nums"] }}
      >
        {money(isIncome ? transaction.amount : -transaction.amount, { signed: true, currency: transaction.accountCurrency })}
      </Text>
    </TouchableOpacity>
  );
}
