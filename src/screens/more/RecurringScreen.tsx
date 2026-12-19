import { useCallback, useMemo, useState } from "react";
import { AppState, Linking, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SHADOWS } from "../../constants";
import { useMoney } from "../../hooks/useMoney";
import { useRecurring } from "../../hooks/useRecurring";
import {
  hasReminderPermission,
  requestReminderPermission,
  syncReminders,
} from "../../services/reminders";
import { useThemeStore } from "../../store/useThemeStore";
import { HomeStackParamList, RecurringItemWithMeta } from "../../types";
import { formatDateKey, formatTime, getUpcomingDates } from "../../utils/recurring";
import DueCard from "../../components/common/DueCard";
import PressableScale from "../../components/common/PressableScale";
import ScreenHeader from "../../components/common/ScreenHeader";

export default function RecurringScreen() {
  const navigation = useNavigation<StackNavigationProp<HomeStackParamList, "RecurringScreen">>();
  const { colors: COLORS } = useThemeStore();
  const { items, due, add, addNow, editFirst, skip } = useRecurring();

  const { upcoming, paused } = useMemo(() => {
    const now = new Date();
    const dueIds = new Set(due.map(({ item }) => item.id));
    return {
      upcoming: items
        .filter((item) => item.isActive && !dueIds.has(item.id))
        .map((item) => ({ item, next: getUpcomingDates(item, now, 1)[0] }))
        .sort((a, b) =>
          (a.next + a.item.remindTime).localeCompare(b.next + b.item.remindTime)
        ),
      paused: items.filter((item) => !item.isActive),
    };
  }, [items, due]);

  // It can also change in the phone's settings while the app is in the background.
  const [isBlocked, setIsBlocked] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const check = () =>
        hasReminderPermission()
          .then((granted) => setIsBlocked(!granted))
          .catch(() => {});
      check();
      const appState = AppState.addEventListener("change", (state) => {
        if (state === "active") check();
      });
      return () => appState.remove();
    }, [])
  );

  const turnOnReminders = async () => {
    if (await requestReminderPermission().catch(() => false)) {
      setIsBlocked(false);
      syncReminders();
    } else {
      Linking.openSettings();
    }
  };

  const edit = (item: RecurringItemWithMeta) =>
    navigation.navigate("EditRecurringScreen", { itemId: item.id });

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>
      <ScreenHeader className="px-5 pb-3" style={{ backgroundColor: COLORS.background }}>
        <View className="flex-row items-center">
          <PressableScale
            scale={0.92}
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            className="w-11 h-11 rounded-full items-center justify-center mr-3"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.textPrimary} />
          </PressableScale>
          <Text className="flex-1 text-xl font-bold" style={{ color: COLORS.textPrimary }}>
            Recurring
          </Text>
          <PressableScale
            scale={0.92}
            accessibilityLabel="Add recurring item"
            onPress={() => navigation.navigate("AddRecurringScreen")}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="plus" size={22} color={COLORS.textPrimary} />
          </PressableScale>
        </View>
      </ScreenHeader>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 && (
          <View className="flex-1 items-center justify-center px-5">
            <MaterialCommunityIcons name="calendar-sync" size={56} color={COLORS.gray300} />
            <Text
              className="text-base font-semibold mt-4"
              style={{ color: COLORS.textSecondary }}
            >
              Nothing recurring yet
            </Text>
            <Text className="text-sm text-center mt-1" style={{ color: COLORS.textMuted }}>
              Save your rent, subscriptions or salary once, then add each one with a tap when it is
              due.
            </Text>
            <PressableScale
              onPress={() => navigation.navigate("AddRecurringScreen")}
              className="rounded-2xl py-3 px-5 mt-5"
              style={{ backgroundColor: COLORS.primary }}
            >
              <Text className="text-sm font-bold" style={{ color: COLORS.textWhite }}>
                Add recurring item
              </Text>
            </PressableScale>
          </View>
        )}

        {isBlocked && items.length > 0 && (
          <View
            className="flex-row items-center rounded-2xl px-4 py-3 mb-3"
            style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
          >
            <MaterialCommunityIcons name="bell-off-outline" size={20} color={COLORS.warning} />
            <Text className="flex-1 text-xs mx-3" style={{ color: COLORS.textSecondary }}>
              Notifications are off. Due items still show on Home.
            </Text>
            <TouchableOpacity accessibilityRole="button" hitSlop={14} onPress={turnOnReminders}>
              <Text className="text-sm font-bold" style={{ color: COLORS.link }}>
                Turn on
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {due.length > 0 && <SectionTitle title="Due" />}
        {due.map(({ item, dueDate }) => (
          <DueCard
            key={item.id}
            item={item}
            dueDate={dueDate}
            onOpen={() => edit(item)}
            onAdd={() => add(item, dueDate)}
            onEditFirst={() => editFirst(item)}
            onSkip={() => skip(item, dueDate)}
          />
        ))}

        {upcoming.length > 0 && <SectionTitle title="Upcoming" />}
        {upcoming.map(({ item, next }) => (
          <ItemRow
            key={item.id}
            item={item}
            status={`Next ${formatDateKey(next)}, ${formatTime(item.remindTime)}`}
            onPress={() => edit(item)}
            onAddNow={() => addNow(item)}
          />
        ))}

        {paused.length > 0 && <SectionTitle title="Paused" />}
        {paused.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            status="No reminders"
            onPress={() => edit(item)}
            onAddNow={() => addNow(item)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function SectionTitle({ title }: { title: string }) {
  const { colors: COLORS } = useThemeStore();
  return (
    <Text
      className="text-xs font-bold uppercase mb-2 mt-2"
      style={{ color: COLORS.textMuted, letterSpacing: 0.5 }}
    >
      {title}
    </Text>
  );
}

function ItemRow({
  item,
  status,
  onPress,
  onAddNow,
}: {
  item: RecurringItemWithMeta;
  status: string;
  onPress: () => void;
  onAddNow: () => void;
}) {
  const money = useMoney();
  const { colors: COLORS } = useThemeStore();
  const color = item.categoryColor ?? COLORS.primary;

  return (
    <View
      className="flex-row items-center rounded-2xl mb-3"
      style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityHint="Opens it for editing"
        onPress={onPress}
        className="flex-1 flex-row items-center pl-4 py-3"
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
        <View className="flex-1">
          <Text
            className="text-sm font-semibold"
            style={{ color: COLORS.textPrimary }}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text
            className="text-sm font-bold"
            style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }}
          >
            {money(item.amount, { currency: item.accountCurrency })}
          </Text>
          <Text className="text-xs mt-0.5" style={{ color: COLORS.textSecondary }}>
            {status} · {item.accountName}
          </Text>
        </View>
      </TouchableOpacity>
      <PressableScale
        accessibilityLabel={`Add ${item.title} now`}
        onPress={onAddNow}
        className="rounded-xl items-center justify-center px-3 mx-3"
        style={{ minHeight: 44, backgroundColor: COLORS.gray200 }}
      >
        <Text className="text-sm font-bold" style={{ color: COLORS.link }}>
          Add now
        </Text>
      </PressableScale>
    </View>
  );
}
