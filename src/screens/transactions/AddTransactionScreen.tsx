import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DatePicker from "../../components/common/DatePicker";
import { COLORS, SHADOWS, DEFAULT_CURRENCY } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { getTransactionById, updateTransaction, getPreviousNotes, createTransaction, getLastAccountId, getTopCategoryIds } from "../../database/queries/transactions";
import { getRecurringItemById, settleByAdding } from "../../database/queries/recurring";
import { syncReminders } from "../../services/reminders";
import { getCategoriesByUser } from "../../database/queries/categories";
import { getAccountById, getAccountsByUser } from "../../database/queries/accounts";
import { getPlannersByUser, getMatchingPlanners } from "../../database/queries/planners";
import { useUserStore } from "../../store/useUserStore";
import { TransactionType, Account, Category, Planner } from "../../types";
import ModalSelector, { ModalOption } from "../../components/common/ModalSelector";
import NoteInput from "../../components/common/NoteInput";
import { getDatabase } from "../../database/db";
import uuid from "react-native-uuid";
import { useRoute } from "@react-navigation/native";
import { useMoney } from "../../hooks/useMoney";
import { getCurrencySymbol } from "../../utils";
import { formatRange, isExpiredOn } from "../../utils/period";
import KeyboardForm from "../../components/common/KeyboardForm";
import ScreenHeader from "../../components/common/ScreenHeader";
import SegmentedControl, { Segment } from "../../components/common/SegmentedControl";
import PressableScale from "../../components/common/PressableScale";
import { hapticSuccess } from "../../utils/haptics";

const TRANSACTION_TYPES: Segment<TransactionType>[] = [
  { value: "expense", label: "Expense", colorKey: "expense", icon: "arrow-up-circle" },
  { value: "income", label: "Income", colorKey: "income", icon: "arrow-down-circle" },
  { value: "investment", label: "Investment", colorKey: "investment", icon: "trending-up" },
  { value: "self_transfer", label: "Transfer", colorKey: "transfer", icon: "swap-horizontal" },
];

const COMMON_CATEGORY_DAYS = 90;
const COMMON_CATEGORY_COUNT = 5;

export default function AddTransactionScreen() {
  const money = useMoney();
  const navigation = useNavigation();
  const route = useRoute();
  const { colors: COLORS } = useThemeStore();
  const transactionId = (route.params as any)?.transactionId;
  const isEditing = !!transactionId;
  const recurringId = (route.params as any)?.recurringId;
  const { user, loadAccounts } = useUserStore();

  // ─── Type ──────────────────────────────────────────────────────────────────
  const [type, setType] = useState<TransactionType>("expense");

  // ─── Date & Time ───────────────────────────────────────────────────────────
  const [dateTime, setDateTime] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  // ─── Amount ────────────────────────────────────────────────────────────────
  const [amount, setAmount] = useState("");

  // ─── Account ───────────────────────────────────────────────────────────────
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [selectedToAccount, setSelectedToAccount] = useState<Account | null>(null);
  const [accountChosen, setAccountChosen] = useState(false); // by the user, so keep it
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showToAccountModal, setShowToAccountModal] = useState(false);

  // ─── Category ──────────────────────────────────────────────────────────────
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [commonCategories, setCommonCategories] = useState<Category[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  // ─── Planner ───────────────────────────────────────────────────────────────
  const [planners, setPlanners] = useState<Planner[]>([]);
  const [selectedPlanner, setSelectedPlanner] = useState<Planner | null>(null);
  const [plannerChosen, setPlannerChosen] = useState(false); // or removed, by the user
  const [matchingPlanners, setMatchingPlanners] = useState<Planner[]>([]);
  const [showPlannerModal, setShowPlannerModal] = useState(false);

  // ─── Note & Description ────────────────────────────────────────────────────
  const [note, setNote] = useState("");
  const [description, setDescription] = useState("");
  const [previousNotes, setPreviousNotes] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);

  // ─── Active theme color based on type ─────────────────────────────────────
  const activeColor = COLORS[TRANSACTION_TYPES.find((t) => t.value === type)?.colorKey ?? "expense"];

  useEffect(() => {
    if (!user) return;
    setAccounts(getAccountsByUser(user.id));
    setPreviousNotes(getPreviousNotes(user.id));
  }, [user]);

  // planners can be added or deleted in their own tab while this form is open
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      const current = getPlannersByUser(user.id);
      setPlanners(current);
      setSelectedPlanner((chosen) => current.find((p) => p.id === chosen?.id) ?? null);
    }, [user])
  );

  useEffect(() => {
    // reload categories when type changes
    if (!user) return;
    if (type === "self_transfer") return;
    const catType = type === "investment" ? "investment" : type === "income" ? "income" : "expense";
    const all = getCategoriesByUser(user.id, catType);
    setCategories(all);

    const since = new Date();
    since.setDate(since.getDate() - COMMON_CATEGORY_DAYS);
    const used = getTopCategoryIds(user.id, type, since.toISOString(), COMMON_CATEGORY_COUNT)
      .map((id) => all.find((c) => c.id === id))
      .filter((c): c is Category => !!c);
    setCommonCategories(
      [...used, ...all.filter((c) => !used.includes(c))].slice(0, COMMON_CATEGORY_COUNT)
    );
  }, [type, user]);

  // start with the account last used for this type
  useEffect(() => {
    if (!user || isEditing || accountChosen) return;
    const active = getAccountsByUser(user.id);
    const lastId = getLastAccountId(user.id, type);
    setSelectedAccount(
      active.find((a) => a.id === lastId) ?? (active.length === 1 ? active[0] : null)
    );
  }, [type, user, isEditing, accountChosen]);

  // choose the planner that budgets for this category on this date, if there is just one
  useEffect(() => {
    if (!user || isEditing) return;
    const matches = selectedCategory
      ? getMatchingPlanners(
          user.id,
          type,
          selectedCategory.id,
          selectedAccount?.currency ?? DEFAULT_CURRENCY,
          dateTime
        )
      : [];
    setMatchingPlanners(matches);
    if (!plannerChosen) setSelectedPlanner(matches.length === 1 ? matches[0] : null);
  }, [user, isEditing, planners, type, selectedCategory, selectedAccount, dateTime, plannerChosen]);

  // pre-fill from a recurring item; saving settles its date
  useEffect(() => {
    const item = recurringId && user ? getRecurringItemById(recurringId) : null;
    if (!item) return;
    setType(item.type);
    setAmount(item.amount.toString());
    setNote(item.title);
    setDescription(item.note ?? "");
    setAccountChosen(true);
    setSelectedAccount(getAccountsByUser(user!.id).find((a) => a.id === item.accountId) ?? null);
    setSelectedCategory(
      getCategoriesByUser(user!.id, item.type).find((c) => c.id === item.categoryId) ?? null
    );
  }, [recurringId, user]);

  // pre-fill data if editing
useEffect(() => {
  if (!isEditing || !user) return;

  const txn = getTransactionById(transactionId);
  if (!txn) return;

  setType(txn.type);
  setAmount(txn.amount.toString());
  setDateTime(new Date(txn.dateTime));
  setNote(txn.note || "");
  setDescription(txn.description || "");

  // set account, even a deleted one, so that editing does not move the money
  const acc = getAccountById(txn.accountId);
  if (acc) setSelectedAccount(acc);

  // set to account for transfer
  if (txn.toAccountId) {
    const toAcc = getAccountById(txn.toAccountId);
    if (toAcc) setSelectedToAccount(toAcc);
  }

  // set category
  const catType = txn.type === "investment" ? "investment" : txn.type === "income" ? "income" : "expense";
  const allCategories = getCategoriesByUser(user.id, catType);
  setCategories(allCategories);
  const cat = allCategories.find((c) => c.id === txn.categoryId);
  if (cat) setSelectedCategory(cat);

  // set planner
  const allPlanners = getPlannersByUser(user.id);
  setPlanners(allPlanners);
  const planner = allPlanners.find((p) => p.id === txn.plannerId);
  if (planner) setSelectedPlanner(planner);

}, [isEditing, transactionId, user]);

  // ─── Modal Options ─────────────────────────────────────────────────────────

  const accountOptions: ModalOption[] = accounts.map((acc) => ({
    id: acc.id,
    label: acc.name,
    subtitle: `${money(acc.currentBalance, { currency: acc.currency })} · ${acc.type.replace("_", " ")}`,
    icon: "bank",
    color: COLORS.primary,
  }));

  const categoryOptions: ModalOption[] = categories.map((cat) => ({
    id: cat.id,
    label: cat.name,
    icon: cat.icon,
    color: cat.color,
  }));

  const toPlannerOption = (p: Planner): ModalOption => ({
    id: p.id,
    label: p.title,
    subtitle: `${formatRange(new Date(p.startDate), new Date(p.endDate))} · ${money(p.totalPlanned)}`,
    icon: "clipboard-list",
    color: COLORS.primary,
  });

  // Judged by the transaction's date, so a late entry still finds its planner.
  const typePlanners = planners.filter((p) => p.type === type);
  const plannerOptions = typePlanners
    .filter((p) => !isExpiredOn(p.endDate, dateTime))
    .map(toPlannerOption);
  const expiredPlannerOptions = typePlanners
    .filter((p) => isExpiredOn(p.endDate, dateTime))
    .map(toPlannerOption);

  // ─── Auto add category to planner if not exists ────────────────────────────

  const ensurePlannerRecord = (plannerId: string, categoryId: string) => {
    const db = getDatabase();
    const existing = db.getFirstSync<any>(
      `SELECT id FROM planner_records WHERE planner_id = ? AND category_id = ?`,
      [plannerId, categoryId]
    );
    if (!existing) {
      const now = new Date().toISOString();
      db.runSync(
        `INSERT INTO planner_records (id, planner_id, category_id, planned_amount, created_at)
         VALUES (?, ?, ?, 0, ?)`,
        [uuid.v4() as string, plannerId, categoryId, now]
      );
    }
  };

  // ─── Type change: categories and planners are type-specific, so clear them ──

  const handleTypeChange = (newType: TransactionType) => {
    if (newType === type) return;
    setType(newType);
    setSelectedCategory(null);
    setSelectedPlanner(null);
    setPlannerChosen(false);
  };

  const choosePlanner = (planner: Planner | null) => {
    setPlannerChosen(true);
    setSelectedPlanner(planner);
  };

  // ─── Save ──────────────────────────────────────────────────────────────────

  const handleSave = () => {
  if (!amount || parseFloat(amount) <= 0) {
    Alert.alert("Invalid Amount", "Please enter a valid amount.");
    return;
  }
  if (!selectedAccount) {
    Alert.alert("No Account", "Please select an account.");
    return;
  }
  if (type === "self_transfer" && !selectedToAccount) {
    Alert.alert("No Destination", "Please select a destination account.");
    return;
  }
  if (type !== "self_transfer" && !selectedCategory) {
    Alert.alert("No Category", "Please select a category.");
    return;
  }
  if (type === "self_transfer" && selectedAccount.id === selectedToAccount?.id) {
    Alert.alert("Same Account", "From and To accounts cannot be the same.");
    return;
  }

  // ─── Planner type validation ───────────────────────────────────────────────
  if (selectedPlanner) {
    if (type === "expense" && selectedPlanner.type !== "expense") {
      Alert.alert(
        "Wrong Planner Type",
        "You selected an income planner for an expense transaction. Please select an expense planner or remove the planner."
      );
      return;
    }
    if (type === "income" && selectedPlanner.type !== "income") {
      Alert.alert(
        "Wrong Planner Type",
        "You selected an expense planner for an income transaction. Please select an income planner or remove the planner."
      );
      return;
    }
  }

  try {
    setLoading(true);

    if (isEditing) {
  // auto create planner record if needed when editing too
  if (selectedPlanner && selectedCategory) {
    ensurePlannerRecord(selectedPlanner.id, selectedCategory.id);
  }
  updateTransaction(transactionId, {
    type,
    accountId: selectedAccount.id,
    toAccountId: selectedToAccount?.id,
    categoryId: selectedCategory?.id || "",
    plannerId: selectedPlanner?.id,
    amount: parseFloat(amount),
    dateTime: dateTime.toISOString(),
    note: note.trim() || undefined,
    description: description.trim() || undefined,
    isArchived: false,
    userId: user!.id,
  });
} else {
  if (selectedPlanner && selectedCategory) {
    ensurePlannerRecord(selectedPlanner.id, selectedCategory.id);
  }
  createTransaction({
    userId: user!.id,
    type,
    accountId: selectedAccount.id,
    toAccountId: selectedToAccount?.id,
    categoryId: selectedCategory?.id || "",
    plannerId: selectedPlanner?.id,
    amount: parseFloat(amount),
    dateTime: dateTime.toISOString(),
    note: note.trim() || undefined,
    description: description.trim() || undefined,
    isArchived: false,
  }, recurringId ? () => settleByAdding(recurringId) : undefined);
}

    if (recurringId) syncReminders();
    loadAccounts();
    hapticSuccess();
    navigation.goBack();
  } catch (error) {
    Alert.alert("Error", "Could not save transaction. Please try again.");
  } finally {
    setLoading(false);
  }
};

  return (
  <View style={{ flex: 1, backgroundColor: COLORS.background }}>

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
            <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>
  {isEditing ? "Edit Transaction" : "Add Transaction"}
</Text>
          </View>
        </View>

        {/* Type Selector */}
        <SegmentedControl options={TRANSACTION_TYPES} value={type} onChange={handleTypeChange} />
      </ScreenHeader>

      <KeyboardForm contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Amount */}
        <View className="flex-row items-center justify-center mt-2 mb-6">
          <Text className="text-3xl font-bold" style={{ color: activeColor }}>
            {getCurrencySymbol(selectedAccount?.currency)}
          </Text>
          <TextInput
            accessibilityLabel="Amount"
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            placeholderTextColor={COLORS.gray400}
            keyboardType="decimal-pad"
            className="px-2 font-bold"
            // Fixed height: iOS can clip the placeholder when it sizes itself
            style={{ color: activeColor, fontSize: 44, height: 64, paddingVertical: 0, minWidth: 130, fontVariant: ["tabular-nums"] }}
          />
        </View>

        {/* From Account */}
        <SectionCard title={type === "self_transfer" ? "From Account" : "Account"} colors={COLORS}>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => setShowAccountModal(true)}
            className="flex-row items-center rounded-xl px-3 py-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: selectedAccount ? activeColor : COLORS.border,
            }}
          >
            <MaterialCommunityIcons
              name="bank-outline"
              size={20}
              color={selectedAccount ? activeColor : COLORS.gray400}
            />
            <Text
              className="flex-1 text-sm ml-2 font-semibold"
              style={{
                color: selectedAccount ? COLORS.textPrimary : COLORS.textMuted,
              }}
            >
              {selectedAccount ? selectedAccount.name : "Select account..."}
            </Text>
            <MaterialCommunityIcons
              name="chevron-down"
              size={20}
              color={COLORS.gray400}
            />
          </TouchableOpacity>
        </SectionCard>

        {/* To Account — only for self transfer */}
        {type === "self_transfer" && (
          <SectionCard title="To Account" colors={COLORS}>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowToAccountModal(true)}
              className="flex-row items-center rounded-xl px-3 py-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: selectedToAccount ? activeColor : COLORS.border,
              }}
            >
              <MaterialCommunityIcons
                name="bank-outline"
                size={20}
                color={selectedToAccount ? activeColor : COLORS.gray400}
              />
              <Text
                className="flex-1 text-sm ml-2 font-semibold"
                style={{
                  color: selectedToAccount
                    ? COLORS.textPrimary
                    : COLORS.textMuted,
                }}
              >
                {selectedToAccount
                  ? selectedToAccount.name
                  : "Select account..."}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color={COLORS.gray400}
              />
            </TouchableOpacity>
          </SectionCard>
        )}

        {/* Category — hidden for self transfer */}
        {type !== "self_transfer" && (
          <SectionCard title="Category" colors={COLORS}>
            <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
              {commonCategories.map((cat) => (
                <Chip
                  key={cat.id}
                  label={cat.name}
                  icon={cat.icon}
                  iconColor={cat.color}
                  selected={cat.id === selectedCategory?.id}
                  activeColor={activeColor}
                  onPress={() => setSelectedCategory(cat)}
                  colors={COLORS}
                />
              ))}
            </View>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowCategoryModal(true)}
              className="flex-row items-center rounded-xl px-3 py-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: selectedCategory ? activeColor : COLORS.border,
              }}
            >
              {selectedCategory ? (
                <View
                  className="w-6 h-6 rounded-full items-center justify-center mr-2"
                  style={{ backgroundColor: selectedCategory.color + "30" }}
                >
                  <MaterialCommunityIcons
                    name={selectedCategory.icon as any}
                    size={14}
                    color={selectedCategory.color}
                  />
                </View>
              ) : (
                <MaterialCommunityIcons
                  name="tag-outline"
                  size={20}
                  color={COLORS.gray400}
                />
              )}
              <Text
                className="flex-1 text-sm ml-1 font-semibold"
                style={{
                  color: selectedCategory
                    ? COLORS.textPrimary
                    : COLORS.textMuted,
                }}
              >
                {selectedCategory ? selectedCategory.name : "All categories"}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color={COLORS.gray400}
              />
            </TouchableOpacity>
          </SectionCard>
        )}

        {/* Date & Time */}
        <SectionCard title="Date & Time" colors={COLORS}>
          <View className="flex-row gap-3">
            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowDatePicker(true)}
              className="flex-1 flex-row items-center rounded-xl px-3 py-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <MaterialCommunityIcons
                name="calendar"
                size={18}
                color={activeColor}
              />
              <Text
                className="text-sm ml-2 font-semibold"
                style={{ color: COLORS.textPrimary }}
              >
                {dateTime.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button"
              onPress={() => setShowTimePicker(true)}
              className="flex-1 flex-row items-center rounded-xl px-3 py-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <MaterialCommunityIcons
                name="clock-outline"
                size={18}
                color={activeColor}
              />
              <Text
                className="text-sm ml-2 font-semibold"
                style={{ color: COLORS.textPrimary }}
              >
                {dateTime.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DatePicker
              value={dateTime}
              mode="date"
              display="default"
              maximumDate={new Date()}
              onChange={(_, selected) => {
                setShowDatePicker(false);
                if (selected) {
                  const updated = new Date(dateTime);
                  updated.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
                  setDateTime(updated);
                }
              }}
            />
          )}

          {showTimePicker && (
            <DatePicker
              value={dateTime}
              mode="time"
              display="default"
              onChange={(_, selected) => {
                setShowTimePicker(false);
                if (selected) {
                  const updated = new Date(dateTime);
                  updated.setHours(selected.getHours(), selected.getMinutes());
                  setDateTime(updated);
                }
              }}
            />
          )}
        </SectionCard>

        {/* Planner — only for expense and income */}
        {(type === "expense" || type === "income") && (
          <SectionCard title="Link to Planner (Optional)" colors={COLORS}>
            {!selectedPlanner && matchingPlanners.length > 1 && (
              <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
                {matchingPlanners.map((p) => (
                  <Chip
                    key={p.id}
                    label={`${p.title} · ${formatRange(new Date(p.startDate), new Date(p.endDate))}`}
                    icon="clipboard-list"
                    iconColor={COLORS.link}
                    selected={false}
                    activeColor={activeColor}
                    onPress={() => choosePlanner(p)}
                    colors={COLORS}
                  />
                ))}
              </View>
            )}
            {/* Side by side, not nested, so screen readers can reach both buttons */}
            <View
              className="flex-row items-center rounded-xl"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: selectedPlanner ? activeColor : COLORS.border,
              }}
            >
              <TouchableOpacity accessibilityRole="button"
                onPress={() => setShowPlannerModal(true)}
                className="flex-1 flex-row items-center px-3 py-3"
              >
                <MaterialCommunityIcons
                  name="clipboard-list-outline"
                  size={20}
                  color={selectedPlanner ? activeColor : COLORS.gray400}
                />
                <Text
                  className="flex-1 text-sm ml-2 font-semibold"
                  style={{ color: selectedPlanner ? COLORS.textPrimary : COLORS.textMuted }}
                >
                  {selectedPlanner ? selectedPlanner.title : "Select planner..."}
                </Text>
                {selectedPlanner && !plannerChosen && !isEditing && (
                  <Text className="text-xs font-semibold mr-2" style={{ color: COLORS.textMuted }}>
                    Auto
                  </Text>
                )}
                <MaterialCommunityIcons name="chevron-down" size={20} color={COLORS.gray400} />
              </TouchableOpacity>
              {selectedPlanner && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove planner"
                  onPress={() => choosePlanner(null)}
                  className="items-center justify-center"
                  style={{ width: 44, height: 44 }}
                >
                  <MaterialCommunityIcons name="close-circle" size={18} color={COLORS.gray400} />
                </TouchableOpacity>
              )}
            </View>
          </SectionCard>
        )}

        {/* Note */}
        <SectionCard title="Note (Optional)" colors={COLORS}>
          <NoteInput
            value={note}
            onChangeText={setNote}
            previousNotes={previousNotes}
          />
        </SectionCard>

        {/* Description */}
        <SectionCard title="Description (Optional)" colors={COLORS}>
          <View
            className="rounded-xl px-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Add more details about this transaction..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
              className="py-3 text-sm"
              style={{
                color: COLORS.textPrimary,
                textAlignVertical: "top",
                minHeight: 80,
                maxHeight: 140, // then scrolls inside, so the cursor stays in view
              }}
            />
          </View>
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
  {loading ? "Saving..." : isEditing ? "Update Transaction" : "Save Transaction"}
</Text>
        </PressableScale>
      </KeyboardForm>

      {/* Modals */}
      <ModalSelector
        visible={showAccountModal}
        title="Select Account"
        options={accountOptions}
        selectedId={selectedAccount?.id}
        onSelect={(opt) => {
          setAccountChosen(true);
          setSelectedAccount(accounts.find((a) => a.id === opt.id) || null);
        }}
        onClose={() => setShowAccountModal(false)}
      />

      <ModalSelector
        visible={showToAccountModal}
        title="Select Destination Account"
        options={accountOptions.filter((a) => a.id !== selectedAccount?.id)}
        selectedId={selectedToAccount?.id}
        onSelect={(opt) => setSelectedToAccount(accounts.find((a) => a.id === opt.id) || null)}
        onClose={() => setShowToAccountModal(false)}
      />

      <ModalSelector
        visible={showCategoryModal}
        title="Select Category"
        options={categoryOptions}
        selectedId={selectedCategory?.id}
        onSelect={(opt) => setSelectedCategory(categories.find((c) => c.id === opt.id) || null)}
        onClose={() => setShowCategoryModal(false)}
      />

      <ModalSelector
        visible={showPlannerModal}
        title="Select Planner"
        options={plannerOptions}
        collapsed={{ options: expiredPlannerOptions, noun: "expired planners" }}
        selectedId={selectedPlanner?.id}
        onSelect={(opt) => choosePlanner(planners.find((p) => p.id === opt.id) || null)}
        onClose={() => setShowPlannerModal(false)}
      />
      </View>
  );
}

// ─── Chip ─────────────────────────────────────────────────────────────────────

function Chip({
  label,
  icon,
  iconColor,
  selected,
  activeColor,
  onPress,
  colors,
}: {
  label: string;
  icon: string;
  iconColor: string;
  selected: boolean;
  activeColor: string;
  onPress: () => void;
  colors: any;
}) {
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="flex-row items-center rounded-full px-3"
      style={{
        height: 40,
        maxWidth: "100%",
        backgroundColor: selected ? activeColor + "20" : colors.gray100,
        borderWidth: 1,
        borderColor: selected ? activeColor : colors.border,
      }}
    >
      <MaterialCommunityIcons name={icon as any} size={16} color={iconColor} />
      <Text
        className="text-xs font-semibold ml-1.5"
        style={{ color: colors.textPrimary, flexShrink: 1 }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({
  title,
  children,
  colors
}: {
  title: string;
  children: React.ReactNode;
  colors: any;
}) {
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