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
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { getPlannersByUser, deletePlanner, getUsedAmountForRecord, getPlannerRecords } from "../../database/queries/planners";
import { useUserStore } from "../../store/useUserStore";
import { Planner, PlannerStackParamList } from "../../types";
import { useMoney } from "../../hooks/useMoney";
import { isExpiredOn } from "../../utils/period";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";
import { hapticDelete } from "../../utils/haptics";

type PlannersNavProp = StackNavigationProp<PlannerStackParamList, "PlannersScreen">;

export default function PlannersScreen() {
  const navigation = useNavigation<PlannersNavProp>();
  const { user } = useUserStore();
  const { colors: COLORS } = useThemeStore();
  const [sections, setSections] = useState<{ title: string; data: Planner[] }[]>([]);

  const loadPlanners = useCallback(() => {
    if (!user) return;
    const all = getPlannersByUser(user.id);
    const now = new Date();

    const active = all.filter((p) => !isExpiredOn(p.endDate, now));
    const expired = all.filter((p) => isExpiredOn(p.endDate, now));

    setSections([
      ...(active.length > 0 ? [{ title: "Active", data: active }] : []),
      ...(expired.length > 0 ? [{ title: "Expired", data: expired }] : []),
    ]);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadPlanners();
    }, [loadPlanners])
  );

  const handleDelete = (planner: Planner) => {
    Alert.alert(
      "Delete Planner",
      `Are you sure you want to delete "${planner.title}"? All records will be deleted too.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deletePlanner(planner.id);
            hapticDelete();
            loadPlanners();
          },
        },
      ]
    );
  };

  const getPlannerProgress = (planner: Planner) => {
  const records = getPlannerRecords(planner.id);
  const totalUsed = records.reduce((sum, record) => {
    return sum + getUsedAmountForRecord(planner.id, record.categoryId, planner.type);
  }, 0);
  return { totalUsed, totalPlanned: planner.totalPlanned };
};

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>

      {/* Header */}
      <ScreenHeader
        className="px-5 pb-3"
        style={{ backgroundColor: COLORS.background }}
      >
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-bold" style={{ color: COLORS.textPrimary }}>Planners</Text>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Add planner"
            onPress={() => navigation.navigate("AddPlannerScreen")}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="plus" size={22} color={COLORS.textPrimary} />
          </PressableScale>
        </View>
      </ScreenHeader>

      {sections.length === 0 ? (
        <EmptyPlanners onAdd={() => navigation.navigate("AddPlannerScreen")} colors={COLORS} />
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
                style={{
                  backgroundColor:
                    section.title === "Active"
                      ? COLORS.income + "20"
                      : COLORS.gray300,
                }}
              >
                <Text
                  className="text-xs font-bold"
                  style={{
                    color:
                      section.title === "Active"
                        ? COLORS.income
                        : COLORS.gray600,
                  }}
                >
                  {section.title}
                </Text>
              </View>
              <View
                className="flex-1 h-px"
                style={{ backgroundColor: COLORS.border }}
              />
              <Text
                className="text-xs ml-2"
                style={{ color: COLORS.textMuted }}
              >
                {section.data.length} planner{section.data.length > 1 ? "s" : ""}
              </Text>
            </View>
          )}
          renderSectionFooter={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => {
            const { totalUsed, totalPlanned } = getPlannerProgress(item);
            const percent = totalPlanned > 0
              ? Math.min((totalUsed / totalPlanned) * 100, 100)
              : 0;
            const isExpired = isExpiredOn(item.endDate, new Date());

            return (
              <PlannerCard
                planner={item}
                totalUsed={totalUsed}
                totalPlanned={totalPlanned}
                percent={percent}
                isExpired={isExpired}
                onPress={() => navigation.navigate("PlannerDetailScreen", { plannerId: item.id })}
                onEdit={() => navigation.navigate("EditPlannerScreen", { plannerId: item.id })}
                onDelete={() => handleDelete(item)}
                colors={COLORS}
              />
            );
          }}
        />
      )}
    </View>
  );
}

// ─── Planner Card ─────────────────────────────────────────────────────────────

function PlannerCard({
  planner,
  totalUsed,
  totalPlanned,
  percent,
  isExpired,
  onPress,
  onEdit,
  onDelete,
  colors
}: {
  planner: Planner;
  totalUsed: number;
  totalPlanned: number;
  percent: number;
  isExpired: boolean;
  onPress: () => void;
  onEdit: () => void;
  onDelete: () => void;
  colors: any;
}) {
  const money = useMoney();
  const typeColor = planner.type === "expense" ? colors.expense : colors.income;
  const progressColor = percent >= 100
    ? colors.error
    : percent >= 80
    ? colors.warning
    : colors.income;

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
      style={{
        backgroundColor: colors.surface,
        ...SHADOWS.sm,
        opacity: isExpired ? 0.7 : 1,
      }}
    >
      {/* Top Row */}
      <View className="flex-row items-start justify-between mb-3">
        <View className="flex-1 mr-3">
          <Text
            className="text-base font-bold"
            style={{ color: colors.textPrimary }}
            numberOfLines={1}
          >
            {planner.title}
          </Text>
          <View className="flex-row items-center mt-1 gap-2">
            <View
              className="px-2 py-0.5 rounded-full"
              style={{ backgroundColor: typeColor + "20" }}
            >
              <Text
                className="text-xs font-semibold capitalize"
                style={{ color: typeColor }}
              >
                {planner.type}
              </Text>
            </View>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              {new Date(planner.startDate).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              })}
              {" → "}
              {new Date(planner.endDate).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </Text>
          </View>
        </View>
        <View className="flex-row gap-2">
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Edit ${planner.title}`} hitSlop={4}
            onPress={onEdit}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: colors.primary + "20" }}
          >
            <MaterialCommunityIcons name="pencil" size={14} color={colors.primary} />
          </PressableScale>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Delete ${planner.title}`} hitSlop={4}
            onPress={onDelete}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: colors.error + "20" }}
          >
            <MaterialCommunityIcons name="trash-can" size={14} color={colors.error} />
          </PressableScale>
        </View>
      </View>

      {/* Amount Row */}
      <View className="flex-row justify-between mb-2">
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          {planner.type === "expense" ? "Spent" : "Earned"}:{" "}
          <Text className="font-bold" style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}>
            {money(totalUsed)}
          </Text>
        </Text>
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          Planned:{" "}
          <Text className="font-bold" style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}>
            {money(totalPlanned)}
          </Text>
        </Text>
      </View>

      {/* Progress Bar */}
      <View
        className="h-2 rounded-full overflow-hidden"
        style={{ backgroundColor: colors.gray200 }}
      >
        <View
          className="h-full rounded-full"
          style={{
            width: `${percent}%`,
            backgroundColor: progressColor,
          }}
        />
      </View>
      <Text
        className="text-xs mt-1 text-right font-semibold"
        style={{ color: progressColor }}
      >
        {percent.toFixed(1)}% {planner.type === "expense" ? "used" : "achieved"}
      </Text>
    </PressableScale>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyPlanners({ onAdd, colors }: { onAdd: () => void; colors: any }) {
  return (
    <View className="flex-1 items-center justify-center px-8">
      <MaterialCommunityIcons
        name="clipboard-list"
        size={64}
        color={colors.gray300}
      />
      <Text
        className="text-lg font-bold mt-4"
        style={{ color: colors.textSecondary }}
      >
        No Planners Yet
      </Text>
      <Text
        className="text-sm text-center mt-2 mb-6"
        style={{ color: colors.textMuted }}
      >
        Create a budget planner to track your spending and income goals
      </Text>
      <TouchableOpacity accessibilityRole="button"
        onPress={onAdd}
        className="px-6 py-3 rounded-2xl"
        style={{ backgroundColor: colors.primary }}
      >
        <Text className="text-white font-bold">Create Planner</Text>
      </TouchableOpacity>
    </View>
  );
}