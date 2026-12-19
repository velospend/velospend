import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { createPlanner, updatePlanner, getPlannerById } from "../../database/queries/planners";
import { useUserStore } from "../../store/useUserStore";
import { PlannerType } from "../../types";
import { useMonthStartStore } from "../../store/useMonthStartStore";
import { getPeriod } from "../../utils/period";
import ScreenHeader from "../../components/common/ScreenHeader";
import SegmentedControl, { Segment } from "../../components/common/SegmentedControl";
import PressableScale from "../../components/common/PressableScale";
import { hapticSuccess } from "../../utils/haptics";

const PLANNER_TYPES: Segment<PlannerType>[] = [
  { label: "Expense", value: "expense", colorKey: "expense", icon: "arrow-up-circle" },
  { label: "Income", value: "income", colorKey: "income", icon: "arrow-down-circle" },
];

export default function AddPlannerScreen() {
  const navigation = useNavigation();
  const { colors: COLORS } = useThemeStore();
  const route = useRoute();
  const { user } = useUserStore();

  const plannerId = (route.params as any)?.plannerId;
  const isEditing = !!plannerId;

  const [title, setTitle] = useState("");
  const [type, setType] = useState<PlannerType>("expense");
  const [totalPlanned, setTotalPlanned] = useState("");
  // New planners cover the user's current month unless they choose other dates.
  const { startDay } = useMonthStartStore();
  const [startDate, setStartDate] = useState(() => getPeriod(new Date(), startDay).start);
  const [endDate, setEndDate] = useState(() => getPeriod(new Date(), startDay).end);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [loading, setLoading] = useState(false);

  const activeColor = COLORS[PLANNER_TYPES.find((t) => t.value === type)?.colorKey ?? "expense"];

  useEffect(() => {
    if (!isEditing) return;
    const planner = getPlannerById(plannerId);
    if (!planner) return;
    setTitle(planner.title);
    setType(planner.type);
    setTotalPlanned(planner.totalPlanned.toString());
    setStartDate(new Date(planner.startDate));
    setEndDate(new Date(planner.endDate));
  }, [plannerId]);

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert("Missing Title", "Please enter a planner title.");
      return;
    }
    if (!totalPlanned || parseFloat(totalPlanned) <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid planned amount.");
      return;
    }
    if (endDate <= startDate) {
      Alert.alert("Invalid Dates", "End date must be after start date.");
      return;
    }

    try {
      setLoading(true);
      if (isEditing) {
        updatePlanner(plannerId, {
          title: title.trim(),
          type,
          totalPlanned: parseFloat(totalPlanned),
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        });
      } else {
        createPlanner({
          userId: user!.id,
          title: title.trim(),
          type,
          totalPlanned: parseFloat(totalPlanned),
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        });
      }
      hapticSuccess();
      navigation.goBack();
    } catch (error) {
      Alert.alert("Error", "Could not save planner. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1"
      style={{ backgroundColor: COLORS.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >

      {/* Header */}
      <ScreenHeader
        className="px-5 pb-3"
        style={{ backgroundColor: COLORS.background }}
      >
        <View className="flex-row items-center">
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            className="w-11 h-11 rounded-full items-center justify-center mr-3"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.textPrimary} />
          </PressableScale>
          <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>
            {isEditing ? "Edit Planner" : "Add Planner"}
          </Text>
        </View>

        {/* Type Selector */}
        <SegmentedControl options={PLANNER_TYPES} value={type} onChange={setType} />
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Title */}
        <SectionCard title="Planner Title" colors={COLORS}>
          <View
            className="flex-row items-center rounded-xl px-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <MaterialCommunityIcons
              name="clipboard-text-outline"
              size={20}
              color={COLORS.gray400}
            />
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. January Gym Budget"
              placeholderTextColor={COLORS.textMuted}
              className="flex-1 py-3 px-2 text-base"
              style={{ color: COLORS.textPrimary }}
            />
          </View>
        </SectionCard>

        {/* Total Planned Amount */}
        <SectionCard title="Total Planned Amount" colors={COLORS}>
          <View
            className="flex-row items-center rounded-xl px-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text
              className="text-xl font-bold mr-1"
              style={{ color: activeColor }}
            >
              ₹
            </Text>
            <TextInput
              value={totalPlanned}
              onChangeText={setTotalPlanned}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              className="flex-1 py-3 px-2 text-xl font-bold"
              style={{ color: COLORS.textPrimary }}
            />
          </View>
        </SectionCard>

        {/* Date Range */}
        <SectionCard title="Date Range" colors={COLORS}>
          <View className="flex-row gap-3">
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowStartPicker(true)}
              className="flex-1 flex-row items-center rounded-xl px-3 py-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <MaterialCommunityIcons
                name="calendar-start"
                size={18}
                color={activeColor}
              />
              <Text
                className="text-sm ml-2 font-semibold"
                style={{ color: COLORS.textPrimary }}
              >
                {startDate.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowEndPicker(true)}
              className="flex-1 flex-row items-center rounded-xl px-3 py-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <MaterialCommunityIcons
                name="calendar-end"
                size={18}
                color={activeColor}
              />
              <Text
                className="text-sm ml-2 font-semibold"
                style={{ color: COLORS.textPrimary }}
              >
                {endDate.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </Text>
            </TouchableOpacity>
          </View>

          {showStartPicker && (
            <DateTimePicker
              value={startDate}
              mode="date"
              display="default"
              onChange={(_, date) => {
                setShowStartPicker(false);
                if (date) setStartDate(date);
              }}
            />
          )}
          {showEndPicker && (
            <DateTimePicker
              value={endDate}
              mode="date"
              display="default"
              onChange={(_, date) => {
                setShowEndPicker(false);
                if (date) setEndDate(date);
              }}
            />
          )}
        </SectionCard>

        {/* Save Button */}
        <PressableScale accessibilityRole="button"
          onPress={handleSave}
          disabled={loading}
          className="mt-2 rounded-2xl py-4 items-center"
          style={{
            backgroundColor: loading ? COLORS.gray300 : COLORS.primary,
            ...SHADOWS.md,
          }}
        >
          <Text className="text-white text-base font-bold">
            {loading ? "Saving..." : isEditing ? "Update Planner" : "Create Planner"}
          </Text>
        </PressableScale>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({ title, children, colors }: { title: string; children: React.ReactNode; colors: any }) {
  return (
    <View
      className="rounded-2xl p-4 mb-4"
      style={{ backgroundColor: colors.surface, ...SHADOWS.sm }}
    >
      <Text
        className="text-sm font-bold mb-3"
        style={{ color: colors.textSecondary }}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}