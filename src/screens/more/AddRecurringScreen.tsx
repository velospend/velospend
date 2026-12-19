import { ReactNode, useEffect, useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SHADOWS } from "../../constants";
import { getAccountsByUser } from "../../database/queries/accounts";
import { getCategoriesByUser } from "../../database/queries/categories";
import {
  createRecurringItem,
  deleteRecurringItem,
  getRecurringItemById,
  setRecurringActive,
  updateRecurringItem,
} from "../../database/queries/recurring";
import { requestReminderPermission, syncReminders } from "../../services/reminders";
import { useThemeStore } from "../../store/useThemeStore";
import { useUserStore } from "../../store/useUserStore";
import { Account, Category, HomeStackParamList, RecurringItem } from "../../types";
import { getCurrencySymbol } from "../../utils";
import { hapticDelete, hapticSuccess } from "../../utils/haptics";
import { Frequency, formatDateKey, formatTime, getUpcomingDates, toDateKey, toMoment } from "../../utils/recurring";
import DatePicker from "../../components/common/DatePicker";
import KeyboardForm from "../../components/common/KeyboardForm";
import ModalSelector from "../../components/common/ModalSelector";
import PressableScale from "../../components/common/PressableScale";
import ScreenHeader from "../../components/common/ScreenHeader";
import SegmentedControl, { Segment } from "../../components/common/SegmentedControl";

const TYPES: Segment<RecurringItem["type"]>[] = [
  { value: "expense", label: "Expense", icon: "arrow-up-circle", colorKey: "expense" },
  { value: "income", label: "Income", icon: "arrow-down-circle", colorKey: "income" },
  { value: "investment", label: "Investment", icon: "trending-up", colorKey: "investment" },
];

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export default function AddRecurringScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<HomeStackParamList, "EditRecurringScreen">>();
  const { colors: COLORS } = useThemeStore();
  const { user } = useUserStore();

  const [editing] = useState(() =>
    route.params?.itemId ? getRecurringItemById(route.params.itemId) : null
  );
  const [shownNextDate] = useState(() =>
    editing ? getUpcomingDates(editing, new Date(), 1)[0] : toDateKey(new Date())
  );

  const [type, setType] = useState<RecurringItem["type"]>(editing?.type ?? "expense");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [note, setNote] = useState(editing?.note ?? "");
  const [accounts] = useState<Account[]>(() => (user ? getAccountsByUser(user.id) : []));
  const [accountId, setAccountId] = useState(
    () =>
      accounts.find((a) => a.id === editing?.accountId)?.id ??
      (accounts.length === 1 ? accounts[0].id : "")
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? "");
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? "monthly");
  const [nextDate, setNextDate] = useState(shownNextDate);
  const [remindTime, setRemindTime] = useState(editing?.remindTime ?? "09:00");
  const [picker, setPicker] = useState<"account" | "category" | "date" | "time" | null>(null);

  useEffect(() => {
    if (user) setCategories(getCategoriesByUser(user.id, type));
  }, [user, type]);

  const account = accounts.find((a) => a.id === accountId);
  const category = categories.find((c) => c.id === categoryId);

  const handleSave = () => {
    const value = parseFloat(amount);
    if (!title.trim()) return Alert.alert("Missing Name", "Please enter a name, such as Rent.");
    if (!(value > 0)) return Alert.alert("Invalid Amount", "Please enter a valid amount.");
    if (!account) return Alert.alert("No Account", "Please select an account.");
    if (!category) return Alert.alert("No Category", "Please select a category.");

    // A new date or frequency starts the schedule again from that date.
    const keepSchedule =
      editing && nextDate === shownNextDate && frequency === editing.frequency;
    const data = {
      type,
      title: title.trim(),
      amount: value,
      accountId: account.id,
      categoryId: category.id,
      frequency,
      firstDate: keepSchedule ? editing.firstDate : nextDate,
      remindTime,
      settledUntil: keepSchedule ? editing.settledUntil : null,
      note: note.trim() || undefined,
    };
    try {
      if (editing) updateRecurringItem(editing.id, data);
      else createRecurringItem({ ...data, userId: user!.id });
      requestReminderPermission()
        .catch(() => false)
        .then(syncReminders);
      hapticSuccess();
      navigation.goBack();
    } catch (error) {
      Alert.alert("Error", "Could not save. Please try again.");
    }
  };

  const handlePause = () => {
    setRecurringActive(editing!, !editing!.isActive);
    syncReminders();
    navigation.goBack();
  };

  const handleDelete = () => {
    Alert.alert(
      `Delete ${editing!.title}?`,
      "Reminders stop. Transactions you already added are kept.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteRecurringItem(editing!.id);
            syncReminders();
            hapticDelete();
            navigation.goBack();
          },
        },
      ]
    );
  };

  const input = {
    placeholderTextColor: COLORS.textMuted,
    style: {
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      fontSize: 16,
      color: COLORS.textPrimary,
      backgroundColor: COLORS.gray100,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
  };

  const selector = (
    value: string | undefined,
    placeholder: string,
    icon: string,
    target: NonNullable<typeof picker>
  ) => (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={() => setPicker(target)}
      className="flex-1 flex-row items-center rounded-xl px-3"
      style={{
        minHeight: 48,
        backgroundColor: COLORS.gray100,
        borderWidth: 1,
        borderColor: COLORS.border,
      }}
    >
      <MaterialCommunityIcons name={icon as any} size={20} color={COLORS.gray400} />
      <Text
        className="flex-1 text-sm font-semibold ml-2"
        style={{ color: value ? COLORS.textPrimary : COLORS.textMuted }}
        numberOfLines={1}
      >
        {value ?? placeholder}
      </Text>
    </TouchableOpacity>
  );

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
          <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>
            {editing ? "Edit Recurring" : "Add Recurring"}
          </Text>
        </View>
        <SegmentedControl
          options={TYPES}
          value={type}
          onChange={(value) => {
            if (value === type) return;
            setType(value);
            setCategoryId("");
          }}
        />
      </ScreenHeader>

      <KeyboardForm contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Card title="Name">
          <TextInput {...input} value={title} onChangeText={setTitle} placeholder="e.g. Rent" />
        </Card>

        <Card title={`Amount (${getCurrencySymbol(account?.currency ?? "INR")})`}>
          <TextInput
            {...input}
            accessibilityLabel="Amount"
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
        </Card>

        <Card title="Account and category">
          <View style={{ gap: 8 }}>
            <View className="flex-row">
              {selector(account?.name, "Select account...", "bank", "account")}
            </View>
            <View className="flex-row">
              {selector(category?.name, "Select category...", "tag", "category")}
            </View>
          </View>
        </Card>

        <Card title="Repeats">
          <View className="flex-row" style={{ gap: 8 }}>
            {FREQUENCIES.map((option) => {
              const isSelected = option.value === frequency;
              return (
                <TouchableOpacity
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setFrequency(option.value)}
                  className="flex-1 rounded-xl items-center justify-center"
                  style={{
                    minHeight: 44,
                    backgroundColor: isSelected ? COLORS.primary : COLORS.gray100,
                  }}
                >
                  <Text
                    className="text-sm font-bold"
                    style={{ color: isSelected ? COLORS.textWhite : COLORS.textSecondary }}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <Card title="Next date and reminder time">
          <View className="flex-row" style={{ gap: 8 }}>
            {selector(formatDateKey(nextDate), "", "calendar", "date")}
            {selector(formatTime(remindTime), "", "clock-outline", "time")}
          </View>
          {picker === "date" && (
            <DatePicker
              value={toMoment(nextDate, "12:00")}
              mode="date"
              minimumDate={toMoment(toDateKey(new Date()), "00:00")}
              onChange={(_, date) => {
                setPicker(null);
                if (date) setNextDate(toDateKey(date));
              }}
            />
          )}
          {picker === "time" && (
            <DatePicker
              value={toMoment(nextDate, remindTime)}
              mode="time"
              onChange={(_, date) => {
                setPicker(null);
                if (date) setRemindTime(date.toTimeString().slice(0, 5));
              }}
            />
          )}
        </Card>

        <Card title="Note (Optional)">
          <TextInput
            {...input}
            value={note}
            onChangeText={setNote}
            placeholder="Added to each transaction"
            multiline
          />
        </Card>

        <PressableScale
          onPress={handleSave}
          className="rounded-2xl py-4 items-center"
          style={{ backgroundColor: COLORS.primary, ...SHADOWS.md }}
        >
          <Text className="text-base font-bold" style={{ color: COLORS.textWhite }}>
            {editing ? "Save Changes" : "Save"}
          </Text>
        </PressableScale>

        {editing && (
          <View className="flex-row mt-3" style={{ gap: 8 }}>
            <PressableScale
              onPress={handlePause}
              className="flex-1 rounded-2xl py-4 items-center"
              style={{ backgroundColor: COLORS.gray200 }}
            >
              <Text className="text-sm font-bold" style={{ color: COLORS.textPrimary }}>
                {editing.isActive ? "Pause" : "Resume"}
              </Text>
            </PressableScale>
            <PressableScale
              onPress={handleDelete}
              className="flex-1 rounded-2xl py-4 items-center"
              style={{ backgroundColor: COLORS.gray200 }}
            >
              <Text className="text-sm font-bold" style={{ color: COLORS.error }}>
                Delete
              </Text>
            </PressableScale>
          </View>
        )}
      </KeyboardForm>

      <ModalSelector
        visible={picker === "account"}
        title="Select Account"
        options={accounts.map((a) => ({
          id: a.id,
          label: a.name,
          subtitle: a.currency,
          icon: "bank",
          color: COLORS.primary,
        }))}
        selectedId={accountId}
        onSelect={(option) => {
          setAccountId(option.id);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
      <ModalSelector
        visible={picker === "category"}
        title="Select Category"
        options={categories.map((c) => ({ id: c.id, label: c.name, icon: c.icon, color: c.color }))}
        selectedId={categoryId}
        onSelect={(option) => {
          setCategoryId(option.id);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </View>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  const { colors: COLORS } = useThemeStore();
  return (
    <View
      className="rounded-2xl p-4 mb-4"
      style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
    >
      <Text className="text-sm font-bold mb-3" style={{ color: COLORS.textSecondary }}>
        {title}
      </Text>
      {children}
    </View>
  );
}
