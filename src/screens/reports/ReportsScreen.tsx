import { createContext, useCallback, useContext, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { COLORS, DEFAULT_CURRENCY, SHADOWS } from "../../constants";
import { getCurrencySymbol, MoneyOptions } from "../../utils";
import { useThemeStore } from "../../store/useThemeStore";
import {
  getReportSummary,
  getMonthlySummary,
  getCategorySummary,
  ReportSummary,
  MonthlySummary,
  CategorySummary,
  getAccountSpending,
  getReportCurrencies,
} from "../../database/queries/reports";
import { useUserStore } from "../../store/useUserStore";
import { getDailyData, DailyData, AccountBalance } from "../../database/queries/reports";
import { Svg, Path, Circle, Line, Text as SvgText, G, Rect } from "react-native-svg";
import { useMonthStartStore } from "../../store/useMonthStartStore";
import {
  endOfDay,
  getReportRange,
  periodsBetween,
  ReportKind,
  startOfDay,
} from "../../utils/period";
import { useMoney } from "../../hooks/useMoney";
import ScreenHeader from "../../components/common/ScreenHeader";
import BottomSheet from "../../components/common/BottomSheet";
import PressableScale from "../../components/common/PressableScale";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

/** The one currency this report is showing. */
const ReportCurrency = createContext<string>(DEFAULT_CURRENCY);

const useReportMoney = () => {
  const money = useMoney();
  const currency = useContext(ReportCurrency);
  return (amount: number, options?: MoneyOptions) => money(amount, { ...options, currency });
};

const PERIODS: { label: string; value: ReportKind | "custom" }[] = [
  { label: "Month", value: "this_month" },
  { label: "3M", value: "3_months" },
  { label: "6M", value: "6_months" },
  { label: "Year", value: "this_year" },
  { label: "Custom", value: "custom" },
];

export default function ReportsScreen() {
  const money = useMoney();
  const { user } = useUserStore();
  const { colors: COLORS } = useThemeStore();

  const [period, setPeriod] = useState<ReportKind | "custom">("this_month");
  const [customStart, setCustomStart] = useState(new Date());
  const [customEnd, setCustomEnd] = useState(new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);

  const [summary, setSummary] = useState<ReportSummary>({
    totalIncome: 0,
    totalExpense: 0,
    totalInvestment: 0,
    savings: 0,
  });
  const [monthlySummary, setMonthlySummary] = useState<MonthlySummary[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<CategorySummary[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<CategorySummary[]>([]);
  const [categoryChartType, setCategoryChartType] = useState<"donut" | "bar">("bar");
  const [activeCategoryTab, setActiveCategoryTab] = useState<"expense" | "income">("expense");
  const [dailyData, setDailyData] = useState<DailyData[]>([]);
  const [accountBalances, setAccountBalances] = useState<AccountBalance[]>([]);
  const [accountChartType, setAccountChartType] = useState<"donut" | "bar">("bar");

  const { startDay } = useMonthStartStore();
  const range =
    period === "custom"
      ? { start: startOfDay(customStart), end: endOfDay(customEnd) }
      : getReportRange(period, new Date(), startDay);
  const rangeStart = range.start.toISOString();
  const rangeEnd = range.end.toISOString();

  const [currencies, setCurrencies] = useState<string[]>([]);
  const [chosenCurrency, setChosenCurrency] = useState("");
  const currency = currencies.includes(chosenCurrency)
    ? chosenCurrency
    : currencies[0] ?? DEFAULT_CURRENCY;

  const loadReports = useCallback(() => {
    if (!user) return;
    setCurrencies(getReportCurrencies(user.id)); // loads again below if this changes `currency`
    const periods = periodsBetween(new Date(rangeStart), new Date(rangeEnd), startDay);

    setSummary(getReportSummary(user.id, rangeStart, rangeEnd, currency));
    setMonthlySummary(getMonthlySummary(user.id, periods, currency));
    setExpenseCategories(getCategorySummary(user.id, rangeStart, rangeEnd, "expense", currency));
    setIncomeCategories(getCategorySummary(user.id, rangeStart, rangeEnd, "income", currency));
    setDailyData(getDailyData(user.id, rangeStart, rangeEnd, currency));
    setAccountBalances(getAccountSpending(user.id, rangeStart, rangeEnd, currency));
  }, [user, rangeStart, rangeEnd, startDay, currency]);

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [loadReports])
  );

  const activeCategories = activeCategoryTab === "expense"
    ? expenseCategories
    : incomeCategories;

  return (
    <ReportCurrency.Provider value={currency}>
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>

      {/* Header */}
      <ScreenHeader
        className="px-5 pb-4"
        style={{ backgroundColor: COLORS.background }}
      >
        <Text className="text-2xl font-bold" style={{ color: COLORS.textPrimary }}>Reports</Text>

        {/* Period Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-3"
          contentContainerStyle={{ gap: 8 }}
        >
          {PERIODS.map((p) => {
            const isSelected = period === p.value;
            return (
              <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                key={p.value}
                onPress={() => {
                  if (p.value === "custom") {
                    setShowCustomModal(true);
                  } else {
                    setPeriod(p.value);
                  }
                }}
                className="px-4 py-1.5 rounded-full"
                style={{
                  backgroundColor: isSelected ? COLORS.primary : COLORS.gray200,
                }}
              >
                <Text
                  className="text-xs font-bold"
                  style={{ color: isSelected ? COLORS.textWhite : COLORS.textSecondary }}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View className="flex-row items-center mt-2" style={{ minHeight: 32 }}>
          <Text className="flex-1 text-xs" style={{ color: COLORS.textSecondary }}>
            {range.start.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            {" → "}
            {range.end.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </Text>
          {currencies.length > 1 && (
            <View className="flex-row rounded-full" style={{ backgroundColor: COLORS.gray200 }}>
              {currencies.map((c) => (
                <TouchableOpacity
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${c}`}
                  accessibilityState={{ selected: c === currency }}
                  hitSlop={{ top: 6, bottom: 6 }}
                  onPress={() => setChosenCurrency(c)}
                  className="items-center justify-center rounded-full px-3"
                  style={{
                    height: 32,
                    minWidth: 44,
                    backgroundColor: c === currency ? COLORS.primary : "transparent",
                  }}
                >
                  <Text
                    className="text-xs font-bold"
                    style={{ color: c === currency ? COLORS.textWhite : COLORS.textSecondary }}
                  >
                    {getCurrencySymbol(c)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        {/* Summary Cards */}
        <View className="flex flex-row flex-wrap justify-between items-center mb-4">
          <SummaryCard
            label="Income"
            amount={summary.totalIncome}
            color={COLORS.income}
            icon="arrow-down-circle"
            colors={COLORS}
          />
          <SummaryCard
            label="Expense"
            amount={summary.totalExpense}
            color={COLORS.expense}
            icon="arrow-up-circle"
            colors={COLORS}
          />
          <SummaryCard
            label="Investment"
            amount={summary.totalInvestment}
            color={COLORS.investment}
            icon="trending-up"
            colors={COLORS}
          />
          <SummaryCard
            label="Savings"
            amount={summary.savings}
            color={summary.savings >= 0 ? COLORS.income : COLORS.expense}
            icon="piggy-bank"
            colors={COLORS}
          />
        </View>

        {/* Income vs Expense Bar Chart */}
        {/* Income vs Expense Bar Chart */}
{monthlySummary.length > 0 && (
  <View
    className="rounded-2xl p-4 mb-4"
    style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
  >
    <Text
      className="text-sm font-bold mb-4"
      style={{ color: COLORS.textPrimary }}
    >
      Income vs Expense
    </Text>
    <CustomBarChart data={monthlySummary} />
    {/* Legend */}
    <View className="flex-row justify-center gap-4 mt-3">
      <View className="flex-row items-center gap-1">
        <View className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.income }} />
        <Text className="text-xs" style={{ color: COLORS.textMuted }}>Income</Text>
      </View>
      <View className="flex-row items-center gap-1">
        <View className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.expense }} />
        <Text className="text-xs" style={{ color: COLORS.textMuted }}>Expense</Text>
      </View>
    </View>
  </View>
)}

        {/* Category Breakdown */}
        <View
          className="rounded-2xl p-4 mb-4"
          style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
        >
          {/* Header */}
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-sm font-bold" style={{ color: COLORS.textPrimary }}>
              Category Breakdown
            </Text>
            {/* Chart Type Toggle */}
            <View
              className="flex-row rounded-xl overflow-hidden"
              style={{ backgroundColor: COLORS.gray100 }}
            >
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Bar chart" hitSlop={{ top: 12, bottom: 12 }} accessibilityState={{ selected: categoryChartType === "bar" }}
                onPress={() => setCategoryChartType("bar")}
                className="px-3 py-1.5"
                style={{
                  backgroundColor: categoryChartType === "bar"
                    ? COLORS.primary
                    : "transparent",
                }}
              >
                <MaterialCommunityIcons
                  name="chart-bar"
                  size={16}
                  color={categoryChartType === "bar" ? "white" : COLORS.gray400}
                />
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Donut chart" hitSlop={{ top: 12, bottom: 12 }} accessibilityState={{ selected: categoryChartType === "donut" }}
                onPress={() => setCategoryChartType("donut")}
                className="px-3 py-1.5"
                style={{
                  backgroundColor: categoryChartType === "donut"
                    ? COLORS.primary
                    : "transparent",
                }}
              >
                <MaterialCommunityIcons
                  name="chart-donut"
                  size={16}
                  color={categoryChartType === "donut" ? "white" : COLORS.gray400}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Expense / Income Tab */}
          <View
            className="flex-row rounded-xl overflow-hidden mb-4"
            style={{ backgroundColor: COLORS.gray100 }}
          >
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setActiveCategoryTab("expense")}
              className="flex-1 py-2 items-center"
              style={{
                backgroundColor: activeCategoryTab === "expense"
                  ? COLORS.primary
                  : "transparent",
              }}
            >
              <Text
                className="text-xs font-bold"
                style={{
                  color: activeCategoryTab === "expense" ? "white" : COLORS.textSecondary,
                }}
              >
                Expense
              </Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setActiveCategoryTab("income")}
              className="flex-1 py-2 items-center"
              style={{
                backgroundColor: activeCategoryTab === "income"
                  ? COLORS.primary
                  : "transparent",
              }}
            >
              <Text
                className="text-xs font-bold"
                style={{
                  color: activeCategoryTab === "income" ? "white" : COLORS.textSecondary,
                }}
              >
                Income
              </Text>
            </TouchableOpacity>
          </View>

          {activeCategories.length === 0 ? (
            <View className="items-center py-8">
              <MaterialCommunityIcons
                name="chart-pie"
                size={40}
                color={COLORS.gray300}
              />
              <Text
                className="text-sm mt-2"
                style={{ color: COLORS.textMuted }}
              >
                No {activeCategoryTab} data for this period
              </Text>
            </View>
          ) : categoryChartType === "donut" ? (
  <DonutChart categories={activeCategories} colors={COLORS} />
) : (
  <HorizontalBarChart categories={activeCategories} colors={COLORS} />
)}
        </View>

        {/* Day-wise Income vs Expense Line Chart */}
{dailyData.length > 0 && (
  <View
    className="rounded-2xl p-4 mb-4"
    style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
  >
    <Text
      className="text-sm font-bold mb-1"
      style={{ color: COLORS.textPrimary }}
    >
      Daily Income vs Expense
    </Text>
    <Text
      className="text-xs mb-4"
      style={{ color: COLORS.textMuted }}
    >
      Day-wise breakdown for selected period
    </Text>
    <DailyLineChart data={dailyData} colors={COLORS} />
    {/* Legend */}
    <View className="flex-row justify-center gap-4 mt-3">
      <View className="flex-row items-center gap-1">
        <View className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.income }} />
        <Text className="text-xs" style={{ color: COLORS.textMuted }}>Income</Text>
      </View>
      <View className="flex-row items-center gap-1">
        <View className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.expense }} />
        <Text className="text-xs" style={{ color: COLORS.textMuted }}>Expense</Text>
      </View>
    </View>
  </View>
)}

{/* Account-wise Balance */}
{accountBalances.length > 0 && (
  <View
    className="rounded-2xl p-4 mb-4"
    style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
  >
    <View className="flex-row items-center justify-between mb-3">
     <Text className="text-sm font-bold" style={{ color: COLORS.textPrimary }}>
  Spending by Account
</Text>
      {/* Chart Type Toggle */}
      <View
        className="flex-row rounded-xl overflow-hidden"
        style={{ backgroundColor: COLORS.gray100 }}
      >
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Bar chart" hitSlop={{ top: 12, bottom: 12 }} accessibilityState={{ selected: accountChartType === "bar" }}
          onPress={() => setAccountChartType("bar")}
          className="px-3 py-1.5"
          style={{
            backgroundColor: accountChartType === "bar"
              ? COLORS.primary
              : "transparent",
          }}
        >
          <MaterialCommunityIcons
            name="chart-bar"
            size={16}
            color={accountChartType === "bar" ? "white" : COLORS.gray400}
          />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Donut chart" hitSlop={{ top: 12, bottom: 12 }} accessibilityState={{ selected: accountChartType === "donut" }}
          onPress={() => setAccountChartType("donut")}
          className="px-3 py-1.5"
          style={{
            backgroundColor: accountChartType === "donut"
              ? COLORS.primary
              : "transparent",
          }}
        >
          <MaterialCommunityIcons
            name="chart-donut"
            size={16}
            color={accountChartType === "donut" ? "white" : COLORS.gray400}
          />
        </TouchableOpacity>
      </View>
    </View>

    {accountChartType === "donut" ? (
      <AccountDonutChart balances={accountBalances} colors={COLORS} />
    ) : (
      <AccountBarChart balances={accountBalances} colors={COLORS} />
    )}
  </View>
)}

        {/* Top Spending Categories */}
        {expenseCategories.length > 0 && (
          <View
            className="rounded-2xl p-4"
            style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
          >
            <Text
              className="text-sm font-bold mb-3"
              style={{ color: COLORS.textPrimary }}
            >
              Top Spending Categories
            </Text>
            {expenseCategories.slice(0, 5).map((cat, index) => (
              <View
                key={cat.categoryId}
                className="flex-row items-center py-2"
                style={{
                  borderBottomWidth: index < Math.min(expenseCategories.length, 5) - 1 ? 1 : 0,
                  borderBottomColor: COLORS.border,
                }}
              >
                <Text
                  className="text-sm font-bold mr-3 w-5"
                  style={{ color: COLORS.textMuted }}
                >
                  #{index + 1}
                </Text>
                <View
                  className="w-8 h-8 rounded-xl items-center justify-center mr-3"
                  style={{ backgroundColor: cat.categoryColor + "20" }}
                >
                  <MaterialCommunityIcons
                    name={cat.categoryIcon as any}
                    size={16}
                    color={cat.categoryColor}
                  />
                </View>
                <Text
                  className="flex-1 text-sm font-semibold"
                  style={{ color: COLORS.textPrimary }}
                >
                  {cat.categoryName}
                </Text>
                <View className="items-end">
                  <Text
                    className="text-sm font-bold"
                    style={{ color: COLORS.expense, fontVariant: ["tabular-nums"] }}
                  >
                    {money(cat.total, { currency })}
                  </Text>
                  <Text className="text-xs" style={{ color: COLORS.textMuted }}>
                    {cat.percentage.toFixed(1)}%
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Custom Date Range Modal */}
      <BottomSheet visible={showCustomModal} title="Custom Date Range" onClose={() => setShowCustomModal(false)}>
            <View className="px-5">

            {/* Start Date */}
            <Text className="text-sm font-semibold mb-2" style={{ color: COLORS.textSecondary }}>
              From
            </Text>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowStartPicker(true)}
              className="flex-row items-center rounded-xl px-3 py-3 mb-3"
              style={{ backgroundColor: COLORS.gray100, borderWidth: 1, borderColor: COLORS.border }}
            >
              <MaterialCommunityIcons name="calendar-start" size={18} color={COLORS.primary} />
              <Text className="text-sm ml-2 font-semibold" style={{ color: COLORS.textPrimary }}>
                {customStart.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              </Text>
            </TouchableOpacity>

            {/* End Date */}
            <Text className="text-sm font-semibold mb-2" style={{ color: COLORS.textSecondary }}>
              To
            </Text>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowEndPicker(true)}
              className="flex-row items-center rounded-xl px-3 py-3 mb-4"
              style={{ backgroundColor: COLORS.gray100, borderWidth: 1, borderColor: COLORS.border }}
            >
              <MaterialCommunityIcons name="calendar-end" size={18} color={COLORS.primary} />
              <Text className="text-sm ml-2 font-semibold" style={{ color: COLORS.textPrimary }}>
                {customEnd.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              </Text>
            </TouchableOpacity>

            {showStartPicker && (
              <DateTimePicker
                value={customStart}
                mode="date"
                display="default"
                onChange={(_, date) => {
                  setShowStartPicker(false);
                  if (date) setCustomStart(date);
                }}
              />
            )}

            {showEndPicker && (
              <DateTimePicker
                value={customEnd}
                mode="date"
                display="default"
                onChange={(_, date) => {
                  setShowEndPicker(false);
                  if (date) setCustomEnd(date);
                }}
              />
            )}

            <View className="flex-row gap-3">
              <PressableScale accessibilityRole="button"
                onPress={() => setShowCustomModal(false)}
                className="flex-1 py-3 rounded-xl items-center"
                style={{ backgroundColor: COLORS.gray100, borderWidth: 1, borderColor: COLORS.border }}
              >
                <Text className="text-sm font-bold" style={{ color: COLORS.textSecondary }}>
                  Cancel
                </Text>
              </PressableScale>
              <PressableScale accessibilityRole="button"
                onPress={() => {
                  if (customEnd < customStart) {
                    setCustomEnd(customStart);
                  }
                  setPeriod("custom");
                  setShowCustomModal(false);
                }}
                className="flex-1 py-3 rounded-xl items-center"
                style={{ backgroundColor: COLORS.primary }}
              >
                <Text className="text-white text-sm font-bold">Apply</Text>
              </PressableScale>
            </View>
            </View>
      </BottomSheet>
    </View>
    </ReportCurrency.Provider>
  );
}

// ─── Summary Card ─────────────────────────────────────────────────────────────

function SummaryCard({
  label,
  amount,
  color,
  icon,
  colors,
}: {
  label: string;
  amount: number;
  color: string;
  icon: string;
  colors: any;
}) {
  const money = useReportMoney();
  return (
    <View
      className="rounded-2xl p-3 mb-4"
      style={{
        backgroundColor: colors.surface,
        width: (SCREEN_WIDTH - 48) / 2,
        ...SHADOWS.sm,
      }}
    >
      <View className="flex-row items-center mb-2">
        <View
          className="w-8 h-8 rounded-xl items-center justify-center mr-2"
          style={{ backgroundColor: color + "20" }}
        >
          <MaterialCommunityIcons name={icon as any} size={16} color={color} />
        </View>
        <Text className="text-xs font-semibold" style={{ color: colors.textSecondary }}>
          {label}
        </Text>
      </View>
      <Text
        className="text-base font-bold"
        style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
      >
        {money(amount)}
      </Text>
      {label === "Savings" && amount < 0 && (
        <Text className="text-xs mt-0.5" style={{ color: colors.expense }}>
          Over budget
        </Text>
      )}
    </View>
  );
}

// ─── Donut Chart ──────────────────────────────────────────────────────────────

function DonutChart({
  categories,
  colors,
}: {
  categories: CategorySummary[];
  colors: any;
}) {
  const money = useReportMoney();
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const top5 = categories.slice(0, 5);
  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 60;
  const innerRadius = 38;

  // calculate segments
  let currentAngle = -90;
  const segments = top5.map((cat) => {
    const percentage = cat.total / total;
    const startAngle = currentAngle;
    const endAngle = currentAngle + percentage * 360;
    currentAngle = endAngle;

    const start = polarToCartesian(cx, cy, radius, startAngle);
    const end = polarToCartesian(cx, cy, radius, endAngle);
    const largeArc = percentage > 0.5 ? 1 : 0;

    const innerStart = polarToCartesian(cx, cy, innerRadius, endAngle);
    const innerEnd = polarToCartesian(cx, cy, innerRadius, startAngle);

    const d = [
      `M ${start.x} ${start.y}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`,
      `L ${innerStart.x} ${innerStart.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerEnd.x} ${innerEnd.y}`,
      "Z",
    ].join(" ");

    return { ...cat, d };
  });

  return (
    <View>
      <View className="items-center mb-4">
        <Svg width={size} height={size}>
          {segments.map((seg, i) => (
            <Path key={i} d={seg.d} fill={seg.categoryColor} />
          ))}
          {/* Center */}
          <Circle cx={cx} cy={cy} r={innerRadius - 2} fill={colors.surface} />
          <SvgText
            x={cx}
            y={cy - 6}
            fontSize="10"
            fill={colors.textMuted}
            textAnchor="middle"
          >
            Total
          </SvgText>
          <SvgText
            x={cx}
            y={cy + 10}
            fontSize="11"
            fontWeight="bold"
            fill={colors.textPrimary}
            textAnchor="middle"
          >
            {money(total, { compact: true })}
          </SvgText>
        </Svg>
      </View>

      {/* Legend */}
      {top5.map((cat) => (
        <View key={cat.categoryId} className="flex-row items-center mb-2">
          <View
            className="w-3 h-3 rounded-full mr-2"
            style={{ backgroundColor: cat.categoryColor }}
          />
          <Text className="flex-1 text-sm" style={{ color: colors.textPrimary }}>
            {cat.categoryName}
          </Text>
          <Text className="text-sm font-bold" style={{ color: colors.textPrimary }}>
            {cat.percentage.toFixed(1)}%
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number
) {
  const rad = ((angleDeg - 0) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

// ─── Horizontal Bar Chart ─────────────────────────────────────────────────────

function HorizontalBarChart({
  categories,
  colors,
}: {
  categories: CategorySummary[];
  colors: any;
}) {
  const money = useReportMoney();
  const top5 = categories.slice(0, 5);

  return (
    <View>
      {top5.map((cat) => (
        <View key={cat.categoryId} className="mb-3">
          <View className="flex-row items-center justify-between mb-1">
            <View className="flex-row items-center gap-2">
              <View
                className="w-6 h-6 rounded-lg items-center justify-center"
                style={{ backgroundColor: cat.categoryColor + "20" }}
              >
                <MaterialCommunityIcons
                  name={cat.categoryIcon as any}
                  size={12}
                  color={cat.categoryColor}
                />
              </View>
              <Text
                className="text-sm font-semibold"
                style={{ color: colors.textPrimary }}
              >
                {cat.categoryName}
              </Text>
            </View>
            <Text className="text-sm font-bold" style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}>
              {money(cat.total)}
            </Text>
          </View>
          <View
            className="h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: colors.gray200 }}
          >
            <View
              className="h-full rounded-full"
              style={{
                width: `${cat.percentage}%`,
                backgroundColor: cat.categoryColor,
              }}
            />
          </View>
          <Text
            className="text-xs mt-0.5 text-right"
            style={{ color: colors.textMuted }}
          >
            {cat.percentage.toFixed(1)}%
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Custom Bar Chart ─────────────────────────────────────────────────────────

function CustomBarChart({ data }: { data: MonthlySummary[] }) {
  const { colors: COLORS } = useThemeStore();
  const money = useReportMoney();
  const chartWidth = SCREEN_WIDTH - 64;
  const chartHeight = 180;
  const paddingLeft = 50;
  const paddingBottom = 30;
  const paddingTop = 10;
  const barAreaWidth = chartWidth - paddingLeft;
  const barAreaHeight = chartHeight - paddingBottom - paddingTop;

  const maxValue = Math.max(
    ...data.map((d) => Math.max(d.income, d.expense)),
    1
  );

  const barGroupWidth = barAreaWidth / data.length;
  const barWidth = Math.max(Math.min((barGroupWidth - 8) / 2, 20), 1);
  const labelEvery = Math.ceil(data.length / 12);

  // y axis labels
  const yLabels = [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
    Math.round(maxValue * ratio)
  );

  return (
    <Svg width={chartWidth} height={chartHeight}>
      {/* Y axis labels and grid lines */}
      {yLabels.map((val, i) => {
        const y = paddingTop + barAreaHeight - (val / maxValue) * barAreaHeight;
        return (
          <G key={i}>
            <SvgText
              x={paddingLeft - 6}
              y={y + 4}
              fontSize="9"
              fill={COLORS.textMuted}
              textAnchor="end"
            >
              {money(val, { compact: true })}
            </SvgText>
            <Rect
              x={paddingLeft}
              y={y}
              width={barAreaWidth}
              height={0.5}
              fill={COLORS.border}
            />
          </G>
        );
      })}

      {/* Bars */}
      {data.map((item, index) => {
        const groupX = paddingLeft + index * barGroupWidth + (barGroupWidth - barWidth * 2 - 4) / 2;

        const incomeHeight = Math.max((item.income / maxValue) * barAreaHeight, 2);
        const expenseHeight = Math.max((item.expense / maxValue) * barAreaHeight, 2);

        const incomeY = paddingTop + barAreaHeight - incomeHeight;
        const expenseY = paddingTop + barAreaHeight - expenseHeight;

        const label =
          index % labelEvery === 0
            ? item.start.toLocaleDateString("en-IN", { month: "short" })
            : "";

        return (
          <G key={index}>
            {/* Income bar */}
            <Rect
              x={groupX}
              y={incomeY}
              width={barWidth}
              height={incomeHeight}
              fill={COLORS.income}
              rx={3}
            />
            {/* Expense bar */}
            <Rect
              x={groupX + barWidth + 4}
              y={expenseY}
              width={barWidth}
              height={expenseHeight}
              fill={COLORS.expense}
              rx={3}
            />
            {/* X label */}
            <SvgText
              x={groupX + barWidth + 2}
              y={chartHeight - 8}
              fontSize="9"
              fill={COLORS.textMuted}
              textAnchor="middle"
            >
              {label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

// ─── Daily Line Chart ─────────────────────────────────────────────────────────

function DailyLineChart({ data, colors }: { data: DailyData[]; colors: any }) {
  const money = useReportMoney();
  const chartWidth = SCREEN_WIDTH - 64;
  const chartHeight = 180;
  const paddingLeft = 45;
  const paddingBottom = 25;
  const paddingTop = 10;
  const chartAreaWidth = chartWidth - paddingLeft;
  const chartAreaHeight = chartHeight - paddingBottom - paddingTop;

  const maxValue = Math.max(
    ...data.map((d) => Math.max(d.income, d.expense)),
    1
  );

  // "YYYY-MM-DD" parses as UTC midnight, so days are always evenly spaced.
  const points = data.map((d) => ({ ...d, day: Date.parse(d.date) }));
  const minDay = points[0].day; // the query sorts by date
  const dayRange = points[points.length - 1].day - minDay || 1;

  const getX = (day: number) =>
    paddingLeft + ((day - minDay) / dayRange) * chartAreaWidth;

  const getY = (value: number) =>
    paddingTop + chartAreaHeight - (value / maxValue) * chartAreaHeight;

  const buildPath = (values: { day: number; value: number }[]) => {
    if (values.length === 0) return "";
    return values
      .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(v.day)} ${getY(v.value)}`)
      .join(" ");
  };

  const incomePath = buildPath(points.map((d) => ({ day: d.day, value: d.income })));
  const expensePath = buildPath(points.map((d) => ({ day: d.day, value: d.expense })));

  const yLabels = [0, 0.5, 1].map((ratio) => Math.round(maxValue * ratio));

  // Label dates left to right, skipping any that would run into the one before.
  const labelSpace = 48;
  let lastLabelX = -labelSpace;
  const labelled = points.map((d) => {
    const fits = getX(d.day) - lastLabelX >= labelSpace;
    if (fits) lastLabelX = getX(d.day);
    return fits;
  });

  return (
    <Svg width={chartWidth} height={chartHeight}>
      {/* Y axis labels and grid */}
      {yLabels.map((val, i) => {
        const y = getY(val);
        return (
          <G key={i}>
            <SvgText
              x={paddingLeft - 6}
              y={y + 4}
              fontSize="9"
              fill={colors.textMuted}
              textAnchor="end"
            >
              {money(val, { compact: true })}
            </SvgText>
            <Line
              x1={paddingLeft}
              y1={y}
              x2={chartWidth}
              y2={y}
              stroke={colors.border}
              strokeWidth={0.5}
            />
          </G>
        );
      })}

      {/* Income line */}
      {incomePath && (
        <Path
          d={incomePath}
          stroke={colors.income}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Expense line */}
      {expensePath && (
        <Path
          d={expensePath}
          stroke={colors.expense}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Data points */}
      {points.map((d, i) => (
        <G key={i}>
          <Circle
            cx={getX(d.day)}
            cy={getY(d.income)}
            r={3}
            fill={colors.income}
          />
          <Circle
            cx={getX(d.day)}
            cy={getY(d.expense)}
            r={3}
            fill={colors.expense}
          />
          {/* Day label */}
          {labelled[i] && (
            <SvgText
              x={getX(d.day)}
              y={chartHeight - 8}
              fontSize="9"
              fill={colors.textMuted}
              textAnchor={getX(d.day) > chartWidth - 20 ? "end" : "middle"}
            >
              {new Date(d.day).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              })}
            </SvgText>
          )}
        </G>
      ))}
    </Svg>
  );
}

// ─── Account Donut Chart ──────────────────────────────────────────────────────

function AccountDonutChart({ balances, colors }: { balances: AccountBalance[]; colors: any }) {
  const money = useReportMoney();
  const total = balances.reduce((sum, b) => sum + b.balance, 0);
  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 60;
  const innerRadius = 38;

  const accountColors = [
    "#6C63FF", "#2ECC71", "#F39C12", "#3498DB",
    "#E74C3C", "#9B59B6", "#1ABC9C", "#E67E22",
  ];

  let currentAngle = -90;
  const segments = balances.map((bal, index) => {
    const percentage = total > 0 ? bal.balance / total : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + percentage * 360;
    currentAngle = endAngle;

    const start = polarToCartesian(cx, cy, radius, startAngle);
    const end = polarToCartesian(cx, cy, radius, endAngle);
    const largeArc = percentage > 0.5 ? 1 : 0;
    const innerStart = polarToCartesian(cx, cy, innerRadius, endAngle);
    const innerEnd = polarToCartesian(cx, cy, innerRadius, startAngle);

    const d = [
      `M ${start.x} ${start.y}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`,
      `L ${innerStart.x} ${innerStart.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerEnd.x} ${innerEnd.y}`,
      "Z",
    ].join(" ");

    return { ...bal, d, color: accountColors[index % accountColors.length] };
  });

  return (
    <View>
      <View className="items-center mb-4">
        <Svg width={size} height={size}>
          {segments.map((seg, i) => (
            <Path key={i} d={seg.d} fill={seg.color} />
          ))}
          <Circle cx={cx} cy={cy} r={innerRadius - 2} fill={colors.surface} />
          <SvgText
            x={cx} y={cy - 6}
            fontSize="10"
            fill={colors.textMuted}
            textAnchor="middle"
          >
            Total
          </SvgText>
          <SvgText
            x={cx} y={cy + 10}
            fontSize="11"
            fontWeight="bold"
            fill={colors.textPrimary}
            textAnchor="middle"
          >
            {money(total, { compact: true })}
          </SvgText>
        </Svg>
      </View>
      {segments.map((seg) => (
        <View key={seg.accountId} className="flex-row items-center mb-2">
          <View
            className="w-3 h-3 rounded-full mr-2"
            style={{ backgroundColor: seg.color }}
          />
          <Text className="flex-1 text-sm" style={{ color: colors.textPrimary }}>
            {seg.accountName}
          </Text>
          <Text className="text-sm font-bold" style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}>
            {money(seg.balance)}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Account Bar Chart ────────────────────────────────────────────────────────

function AccountBarChart({ balances, colors }: { balances: AccountBalance[]; colors: any }) {
  const money = useReportMoney();
  const accountColors = [
    "#6C63FF", "#2ECC71", "#F39C12", "#3498DB",
    "#E74C3C", "#9B59B6", "#1ABC9C", "#E67E22",
  ];

  return (
    <View>
      {balances.map((bal, index) => (
        <View key={bal.accountId} className="mb-3">
          <View className="flex-row items-center justify-between mb-1">
            <View className="flex-row items-center gap-2">
              <View
                className="w-6 h-6 rounded-lg items-center justify-center"
                style={{ backgroundColor: accountColors[index % accountColors.length] + "20" }}
              >
                <MaterialCommunityIcons
                  name="bank"
                  size={12}
                  color={accountColors[index % accountColors.length]}
                />
              </View>
              <Text
                className="text-sm font-semibold"
                style={{ color: colors.textPrimary }}
              >
                {bal.accountName}
              </Text>
            </View>
            <Text className="text-sm font-bold" style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}>
              {money(bal.balance)}
            </Text>
          </View>
          <View
            className="h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: colors.gray200 }}
          >
            <View
              className="h-full rounded-full"
              style={{
                width: `${Math.max(bal.percentage, 1)}%`,
                backgroundColor: accountColors[index % accountColors.length],
              }}
            />
          </View>
          <Text
            className="text-xs mt-0.5 text-right"
            style={{ color: colors.textMuted }}
          >
            {bal.percentage.toFixed(1)}%
          </Text>
        </View>
      ))}
    </View>
  );
}