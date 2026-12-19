import { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  SectionList,
  Alert,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS, INVESTMENT_TYPES } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { getInvestmentsByUser, deleteInvestment } from "../../database/queries/investments";
import { useUserStore } from "../../store/useUserStore";
import { Investment, MoreStackParamList } from "../../types";
import { useMoney } from "../../hooks/useMoney";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";
import { hapticDelete } from "../../utils/haptics";

type InvestmentsNavProp = StackNavigationProp<MoreStackParamList, "InvestmentsScreen">;

export default function InvestmentsScreen() {
  const money = useMoney();
  const navigation = useNavigation<InvestmentsNavProp>();
  const { colors: COLORS } = useThemeStore();
  const { user } = useUserStore();
  const [sections, setSections] = useState<{ title: string; data: Investment[] }[]>([]);
  const [totalInvested, setTotalInvested] = useState(0);
  const [totalCurrentValue, setTotalCurrentValue] = useState(0);

  const loadInvestments = useCallback(() => {
    if (!user) return;
    const all = getInvestmentsByUser(user.id);

    // group by type
    const grouped = new Map<string, Investment[]>();
    all.forEach((inv) => {
      const typeLabel = INVESTMENT_TYPES.find((t) => t.value === inv.type)?.label || inv.type;
      if (!grouped.has(typeLabel)) grouped.set(typeLabel, []);
      grouped.get(typeLabel)!.push(inv);
    });

    setSections(
      Array.from(grouped.entries()).map(([title, data]) => ({ title, data }))
    );
    setTotalInvested(all.reduce((sum, inv) => sum + inv.totalInvested, 0));
    setTotalCurrentValue(all.reduce((sum, inv) => sum + inv.currentValue, 0));
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadInvestments();
    }, [loadInvestments])
  );

  const totalReturns = totalCurrentValue - totalInvested;
  const returnsPercent = totalInvested > 0
    ? ((totalReturns / totalInvested) * 100).toFixed(2)
    : "0.00";
  const isPositive = totalReturns >= 0;

  const handleDelete = (investment: Investment) => {
    Alert.alert(
      "Delete Investment",
      `Are you sure you want to delete "${investment.investmentName}"? All transactions will be deleted too.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteInvestment(investment.id);
            hapticDelete();
            loadInvestments();
          },
        },
      ]
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>

      {/* Header */}
      <ScreenHeader
        className="px-5 pb-3"
        style={{ backgroundColor: COLORS.background }}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Go back"
              onPress={() => navigation.goBack()}
              className="w-11 h-11 rounded-full items-center justify-center mr-3"
              style={{ backgroundColor: COLORS.gray200 }}
            >
              <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.textPrimary} />
            </PressableScale>
            <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>Investments</Text>
          </View>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Add investment"
            onPress={() => navigation.navigate("AddInvestmentScreen")}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="plus" size={22} color={COLORS.textPrimary} />
          </PressableScale>
        </View>

        {/* Portfolio Summary */}
        <View
          className="mt-4 p-4 rounded-2xl"
          style={{ backgroundColor: COLORS.surface }}
        >
          <Text className="text-sm mb-1" style={{ color: COLORS.textSecondary }}>
            Total Portfolio Value
          </Text>
          <Text style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }} className="text-3xl font-bold">
            {money(totalCurrentValue)}
          </Text>
          <View className="flex-row items-center justify-between mt-2">
            <Text style={{ color: COLORS.textSecondary, fontVariant: ["tabular-nums"] }} className="text-xs">
              Invested: {money(totalInvested)}
            </Text>
            <View
              className="flex-row items-center px-2 py-1 rounded-full"
              style={{ backgroundColor: (isPositive ? COLORS.income : COLORS.expense) + "20" }}
            >
              <MaterialCommunityIcons
                name={isPositive ? "trending-up" : "trending-down"}
                size={14}
                color={isPositive ? COLORS.income : COLORS.expense}
              />
              <Text style={{ color: isPositive ? COLORS.income : COLORS.expense, fontVariant: ["tabular-nums"] }} className="text-xs font-bold ml-1">
                {money(totalReturns, { signed: true })} ({returnsPercent}%)
              </Text>
            </View>
          </View>
        </View>
      </ScreenHeader>

      {sections.length === 0 ? (
        <EmptyInvestments onAdd={() => navigation.navigate("AddInvestmentScreen")} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <View className="flex-row items-center mb-3 mt-2">
              <View
                className="px-3 py-1 rounded-full mr-2"
                style={{ backgroundColor: COLORS.investment + "20" }}
              >
                <Text
                  className="text-xs font-bold"
                  style={{ color: COLORS.investment }}
                >
                  {section.title}
                </Text>
              </View>
              <View
                className="flex-1 h-px"
                style={{ backgroundColor: COLORS.border }}
              />
              <Text className="text-xs ml-2" style={{ color: COLORS.textMuted }}>
                {section.data.length} investment{section.data.length > 1 ? "s" : ""}
              </Text>
            </View>
          )}
          renderSectionFooter={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <InvestmentCard
              investment={item}
              onPress={() => navigation.navigate("InvestmentDetailScreen", { investmentId: item.id })}
              onEdit={() => navigation.navigate("EditInvestmentScreen", { investmentId: item.id })}
              onDelete={() => handleDelete(item)}
            />
          )}
        />
      )}
    </View>
  );
}

// ─── Investment Card ──────────────────────────────────────────────────────────

function InvestmentCard({
  investment,
  onPress,
  onEdit,
  onDelete,
}: {
  investment: Investment;
  onPress: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { colors: COLORS } = useThemeStore();
  const money = useMoney();
  const returns = investment.currentValue - investment.totalInvested;
  const returnsPercent = investment.totalInvested > 0
    ? ((returns / investment.totalInvested) * 100).toFixed(2)
    : "0.00";
  const isPositive = returns >= 0;

  return (
    <PressableScale accessibilityRole="button"
      onPress={onPress}
      accessibilityActions={[
        { name: "edit", label: "Edit" },
        { name: "delete", label: "Delete" },
      ]}
      onAccessibilityAction={(e) =>
        e.nativeEvent.actionName === "edit" ? onEdit() : onDelete()
      }
      className="rounded-2xl p-4 mb-3"
      style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
    >
      <View className="flex-row items-start justify-between">
        <View className="flex-row items-center flex-1">
          <View
            className="w-12 h-12 rounded-2xl items-center justify-center mr-3"
            style={{ backgroundColor: COLORS.investment + "20" }}
          >
            <MaterialCommunityIcons
              name="trending-up"
              size={24}
              color={COLORS.investment}
            />
          </View>
          <View className="flex-1">
            <Text
              className="text-base font-bold"
              style={{ color: COLORS.textPrimary }}
              numberOfLines={1}
            >
              {investment.investmentName}
            </Text>
            <View className="flex-row items-center mt-1 gap-2">
              <View
                className="px-2 py-0.5 rounded-full"
                style={{ backgroundColor: COLORS.investment + "20" }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: COLORS.investment }}
                >
                  {investment.recurringType === "recurring"
                    ? `${investment.recurrencePeriod} SIP`
                    : "One-time"}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <View className="flex-row gap-2">
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Edit ${investment.investmentName}`} hitSlop={4}
            onPress={onEdit}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.primary + "20" }}
          >
            <MaterialCommunityIcons name="pencil" size={14} color={COLORS.primary} />
          </PressableScale>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Delete ${investment.investmentName}`} hitSlop={4}
            onPress={onDelete}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.error + "20" }}
          >
            <MaterialCommunityIcons name="trash-can" size={14} color={COLORS.error} />
          </PressableScale>
        </View>
      </View>

      {/* Values */}
      <View
        className="flex-row mt-3 pt-3"
        style={{ borderTopWidth: 1, borderTopColor: COLORS.border }}
      >
        <View className="flex-1">
          <Text className="text-xs" style={{ color: COLORS.textMuted }}>Invested</Text>
          <Text className="text-sm font-bold mt-0.5" style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }}>
            {money(investment.totalInvested)}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs" style={{ color: COLORS.textMuted }}>Current Value</Text>
          <Text className="text-sm font-bold mt-0.5" style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }}>
            {money(investment.currentValue)}
          </Text>
        </View>
        <View className="flex-1 items-end">
          <Text className="text-xs" style={{ color: COLORS.textMuted }}>Returns</Text>
          <View className="flex-row items-center mt-0.5">
            <MaterialCommunityIcons
              name={isPositive ? "trending-up" : "trending-down"}
              size={14}
              color={isPositive ? COLORS.income : COLORS.expense}
            />
            <Text
              className="text-sm font-bold ml-0.5"
              style={{ color: isPositive ? COLORS.income : COLORS.expense }}
            >
              {returnsPercent}%
            </Text>
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyInvestments({ onAdd }: { onAdd: () => void }) {
  const { colors: COLORS } = useThemeStore();
  return (
    <View className="flex-1 items-center justify-center px-8">
      <MaterialCommunityIcons name="chart-line" size={64} color={COLORS.gray300} />
      <Text className="text-lg font-bold mt-4" style={{ color: COLORS.textSecondary }}>
        No Investments Yet
      </Text>
      <Text className="text-sm text-center mt-2 mb-6" style={{ color: COLORS.textMuted }}>
        Start tracking your investments and watch your portfolio grow
      </Text>
      <TouchableOpacity accessibilityRole="button"
        onPress={onAdd}
        className="px-6 py-3 rounded-2xl"
        style={{ backgroundColor: COLORS.primary }}
      >
        <Text className="text-white font-bold">Add Investment</Text>
      </TouchableOpacity>
    </View>
  );
}