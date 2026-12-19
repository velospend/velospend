import { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Alert,
} from "react-native";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { getTransactionById, deleteTransaction, restoreTransactions } from "../../database/queries/transactions";
import { getCategoriesByUser } from "../../database/queries/categories";
import { getAccountById } from "../../database/queries/accounts";
import { getPlannersByUser } from "../../database/queries/planners";
import { useUserStore } from "../../store/useUserStore";
import { Transaction, HomeStackParamList } from "../../types";
import { useMoney } from "../../hooks/useMoney";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";
import { hapticDelete, hapticSuccess } from "../../utils/haptics";

type DetailNavProp = StackNavigationProp<HomeStackParamList, "TransactionDetailScreen">;
type DetailRouteProp = RouteProp<HomeStackParamList, "TransactionDetailScreen">;

const TYPE_CONFIG: Record<string, { colorKey: "expense" | "income" | "investment" | "transfer"; icon: string; label: string }> = {
  expense: { colorKey: "expense", icon: "arrow-up-circle", label: "Expense" },
  income: { colorKey: "income", icon: "arrow-down-circle", label: "Income" },
  investment: { colorKey: "investment", icon: "trending-up", label: "Investment" },
  self_transfer: { colorKey: "transfer", icon: "swap-horizontal", label: "Transfer" },
};

export default function TransactionDetailScreen() {
  const money = useMoney();
  const navigation = useNavigation<DetailNavProp>();
  const { colors: COLORS } = useThemeStore();
  const route = useRoute<DetailRouteProp>();
  const { transactionId } = route.params;
  const { user, loadAccounts } = useUserStore();

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryIcon, setCategoryIcon] = useState("");
  const [categoryColor, setCategoryColor] = useState<string>(COLORS.primary);
  const [accountName, setAccountName] = useState("");
  const [accountCurrency, setAccountCurrency] = useState<string | undefined>();
  const [toAccountName, setToAccountName] = useState("");
  const [plannerTitle, setPlannerTitle] = useState("");

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      const txn = getTransactionById(transactionId);
      if (!txn) return;
      setTransaction(txn);

      const categories = getCategoriesByUser(user.id);
      const planners = getPlannersByUser(user.id);

      const category = categories.find((c) => c.id === txn.categoryId);
      const account = getAccountById(txn.accountId);
      const toAccount = txn.toAccountId ? getAccountById(txn.toAccountId) : null;
      const planner = planners.find((p) => p.id === txn.plannerId);

      setCategoryName(category?.name || "");
      setCategoryIcon(category?.icon || "");
      setCategoryColor(category?.color || COLORS.primary);
      setAccountName(account?.name || "Unknown Account");
      setAccountCurrency(account?.currency);
      setToAccountName(toAccount?.name || "");
      setPlannerTitle(planner?.title || "");
    }, [transactionId, user])
  );

  const handleDelete = () => {
    Alert.alert(
      "Delete Transaction",
      "Are you sure you want to delete this transaction? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (transaction) {
              deleteTransaction(transaction.id);
            hapticDelete();
              loadAccounts();
              navigation.goBack();
            }
          },
        },
      ]
    );
  };

  const handleRestore = () => {
    if (!transaction) return;
    restoreTransactions([transaction.id]);
    hapticSuccess();
    setTransaction({ ...transaction, isArchived: false });
  };

  if (!transaction) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: COLORS.background }}>
        <Text style={{ color: COLORS.textMuted }}>Transaction not found.</Text>
      </View>
    );
  }

  const config = TYPE_CONFIG[transaction.type] || TYPE_CONFIG.expense;
  const typeColor = COLORS[config.colorKey];
  const isIncome = transaction.type === "income";

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>

      {/* Header */}
      <ScreenHeader
        className="px-5 pb-6"
        style={{ backgroundColor: COLORS.background }}
      >
        <View className="flex-row items-center justify-between">
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.textPrimary} />
          </PressableScale>
          <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>Transaction Detail</Text>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Delete transaction"
            onPress={handleDelete}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="trash-can" size={20} color={COLORS.textPrimary} />
          </PressableScale>
        </View>

        {/* Amount */}
        <View className="items-center mt-5">
          <View
            className="w-16 h-16 rounded-full items-center justify-center mb-3"
            style={{ backgroundColor: typeColor + "20" }}
          >
            <MaterialCommunityIcons
              name={config.icon as any}
              size={32}
              color={typeColor}
            />
          </View>
          <Text style={{ color: typeColor, fontVariant: ["tabular-nums"] }} className="text-4xl font-bold">
            {money(isIncome ? transaction.amount : -transaction.amount, { signed: true, currency: accountCurrency })}
          </Text>
          <Text className="text-sm mt-1" style={{ color: COLORS.textSecondary }}>
            {config.label}
            {transaction.isArchived ? " · Archived" : ""}
          </Text>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        {/* Main Details Card */}
        <View
          className="rounded-2xl overflow-hidden mb-4"
          style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
        >
          <DetailRow
            icon="calendar"
            label="Date & Time"
            value={new Date(transaction.dateTime).toLocaleString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
            colors={COLORS}
          />
          <DetailRow
            icon="bank"
            label={transaction.type === "self_transfer" ? "From Account" : "Account"}
            value={accountName}
            colors={COLORS}
          />
          {transaction.type === "self_transfer" && toAccountName && (
            <DetailRow
              icon="bank-transfer"
              label="To Account"
              value={toAccountName}
              colors={COLORS}
            />
          )}
          {transaction.type !== "self_transfer" && categoryName && (
            <DetailRow
              icon={categoryIcon || "tag"}
              label="Category"
              value={categoryName}
              iconColor={categoryColor}
              isLast={!plannerTitle}
              colors={COLORS}
            />
          )}
          {plannerTitle && (
            <DetailRow
              icon="clipboard-list"
              label="Planner"
              value={plannerTitle}
              isLast
              colors={COLORS}
            />
          )}
        </View>

        {/* Note */}
        {transaction.note && (
          <View
            className="rounded-2xl p-4 mb-4"
            style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
          >
            <Text
              className="text-xs font-bold uppercase mb-2"
              style={{ color: COLORS.textMuted, letterSpacing: 0.5 }}
            >
              Note
            </Text>
            <Text
              className="text-sm font-semibold"
              style={{ color: COLORS.textPrimary }}
            >
              {transaction.note}
            </Text>
          </View>
        )}

        {/* Description */}
        {transaction.description && (
          <View
            className="rounded-2xl p-4 mb-4"
            style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
          >
            <Text
              className="text-xs font-bold uppercase mb-2"
              style={{ color: COLORS.textMuted, letterSpacing: 0.5 }}
            >
              Description
            </Text>
            <Text
              className="text-sm"
              style={{ color: COLORS.textSecondary, lineHeight: 20 }}
            >
              {transaction.description}
            </Text>
          </View>
        )}

        {transaction.isArchived && (
          <PressableScale
            onPress={handleRestore}
            className="rounded-2xl py-4 items-center flex-row justify-center mb-3"
            style={{ backgroundColor: COLORS.gray200, gap: 8 }}
          >
            <MaterialCommunityIcons name="archive-arrow-up-outline" size={18} color={COLORS.link} />
            <Text className="text-base font-bold" style={{ color: COLORS.link }}>
              Restore
            </Text>
          </PressableScale>
        )}

        {/* Edit Button */}
        <PressableScale accessibilityRole="button"
          onPress={() =>
            navigation.navigate("EditTransactionScreen", {
              transactionId: transaction.id,
            })
          }
          className="rounded-2xl py-4 items-center flex-row justify-center"
          style={{ backgroundColor: COLORS.primary, gap: 8, ...SHADOWS.md }}
        >
          <MaterialCommunityIcons name="pencil" size={18} color="white" />
          <Text className="text-white text-base font-bold">Edit Transaction</Text>
        </PressableScale>
      </ScrollView>
    </View>
  );
}

// ─── Detail Row ───────────────────────────────────────────────────────────────

function DetailRow({
  icon,
  label,
  value,
  iconColor,
  isLast,
  colors
}: {
  icon: string;
  label: string;
  value: string;
  iconColor?: string;
  isLast?: boolean;
  colors: any;
}) {
  return (
    <View
      className="flex-row items-center px-4 py-3"
      style={{
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      <View
        className="w-8 h-8 rounded-full items-center justify-center mr-3"
        style={{ backgroundColor: (iconColor || colors.primary) + "20" }}
      >
        <MaterialCommunityIcons
          name={icon as any}
          size={16}
          color={iconColor || colors.primary}
        />
      </View>
      <View className="flex-1">
        <Text className="text-xs" style={{ color: colors.textMuted }}>
          {label}
        </Text>
        <Text
          className="text-sm font-semibold mt-0.5"
          style={{ color: colors.textPrimary }}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}