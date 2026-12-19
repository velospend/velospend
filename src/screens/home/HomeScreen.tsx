import { useEffect, useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Platform,
  RefreshControl
} from "react-native";
import { useNavigation,useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS, SPACING, RADIUS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { useUserStore } from "../../store/useUserStore";
import { useTransactionStore } from "../../store/useTransactionStore";
import { Account, Transaction, TransactionWithMeta } from "../../types";
import { HomeStackParamList } from "../../types";
import { usePrivacyStore } from "../../store/usePrivacyStore";
import { useMoney } from "../../hooks/useMoney";
import { useRecurring } from "../../hooks/useRecurring";
import DueCard from "../../components/common/DueCard";
import { sumBalancesByCurrency } from "../../utils";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";

const MAX_DUE = 3;

type HomeNavProp = StackNavigationProp<HomeStackParamList, "HomeScreen">;

export default function HomeScreen() {
  const money = useMoney();
  const { colors: COLORS } = useThemeStore();
  
  const navigation = useNavigation<HomeNavProp>();
  const { user, accounts, loadUser, loadAccounts } = useUserStore();
  const { recentTransactions, loadRecentTransactions } = useTransactionStore();
  const { due, add, editFirst, skip } = useRecurring();

  useFocusEffect(
  useCallback(() => {
    loadUser();
  }, [])
);

useFocusEffect(
  useCallback(() => {
    if (user) loadRecentTransactions(user.id);
  }, [user])
);

const [refreshing, setRefreshing] = useState(false);

const onRefresh = useCallback(() => {
  setRefreshing(true);
  loadUser();
  if (user) loadRecentTransactions(user.id);
  setRefreshing(false);
}, [user]);

const { isHidden, toggle } = usePrivacyStore();

  const totals = sumBalancesByCurrency(accounts);

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>

      {/* Header */}
      <ScreenHeader
        className="px-5 pb-2"
        style={{ backgroundColor: COLORS.background }}
      >
        <View className="flex-row items-center justify-between">
          <Text
            className="text-lg font-bold flex-1"
            style={{ color: COLORS.textPrimary }}
            numberOfLines={1}
          >
            Hi, {user?.name || "Guest"} 👋
          </Text>
          <PressableScale
            scale={0.92}
            accessibilityLabel="Menu"
            onPress={() => navigation.navigate("MoreScreen")}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="menu" size={22} color={COLORS.textPrimary} />
          </PressableScale>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={COLORS.primary}
      colors={[COLORS.primary]}
    />
  }
      >
        {/* Total Balance: one figure per currency, since they can't be added up */}
        <View className="px-5 mt-2">
          <View className="flex-row items-center">
            <Text className="text-sm mr-2" style={{ color: COLORS.textSecondary }}>
              Total balance
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={isHidden ? "Show amounts" : "Hide amounts"}
              hitSlop={14}
              onPress={toggle}
            >
              <MaterialCommunityIcons
                name={isHidden ? "eye-off" : "eye"}
                size={18}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>
          {(totals.length > 0 ? totals : [{ currency: "INR", total: 0 }]).map((t, index) => (
            <Text
              key={t.currency}
              numberOfLines={1}
              adjustsFontSizeToFit
              className={index === 0 ? "text-4xl font-bold mt-1" : "text-xl font-bold mt-1"}
              style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }}
            >
              {money(t.total, { currency: t.currency })}
            </Text>
          ))}
        </View>

        {due.length > 0 && (
          <View className="mt-6 px-5">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-base font-bold" style={{ color: COLORS.textPrimary }}>
                Due
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => navigation.navigate("RecurringScreen")}
              >
                <Text className="text-sm font-semibold" style={{ color: COLORS.link }}>
                  {due.length > MAX_DUE ? `See all (${due.length})` : "Recurring"}
                </Text>
              </TouchableOpacity>
            </View>
            {due.slice(0, MAX_DUE).map(({ item, dueDate }) => (
              <DueCard
                key={item.id}
                item={item}
                dueDate={dueDate}
                onOpen={() => navigation.navigate("EditRecurringScreen", { itemId: item.id })}
                onAdd={() => add(item, dueDate)}
                onEditFirst={() => editFirst(item)}
                onSkip={() => skip(item, dueDate)}
              />
            ))}
          </View>
        )}

        {/* Account Cards Carousel */}
<View className="mt-6">
  <View className="flex-row items-center justify-between px-5 mb-3">
    <Text
      className="text-base font-bold"
      style={{ color: COLORS.textPrimary }}
    >
      My Accounts
    </Text>
    <View className="flex-row items-center gap-3">
    <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate("AccountsScreen")}>
      <Text
        className="text-sm font-semibold"
        style={{ color: COLORS.link }}
      >
        See All
      </Text>
    </TouchableOpacity>
    </View>
  </View>

  {accounts.length === 0 ? (
    <PressableScale accessibilityRole="button"
      onPress={() => navigation.navigate("AddAccountScreen")}
      className="mx-5 p-5 rounded-2xl items-center"
      style={{
        backgroundColor: COLORS.surface,
        borderWidth: 2,
        borderColor: COLORS.border,
        borderStyle: "dashed",
        ...SHADOWS.sm,
      }}
    >
      <MaterialCommunityIcons
        name="bank-plus"
        size={36}
        color={COLORS.primary}
      />
      <Text
        className="text-sm font-bold mt-2"
        style={{ color: COLORS.textPrimary }}
      >
        Add Your First Account
      </Text>
      <Text
        className="text-xs text-center mt-1"
        style={{ color: COLORS.textMuted }}
      >
        Track your bank, cash, wallet and more
      </Text>
    </PressableScale>
  ) : (
    <FlatList
      data={[...accounts, { id: "add", name: "add" } as any]}
      keyExtractor={(item) => item.id}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: SPACING.base }}
      ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
      renderItem={({ item }) => {
        if (item.id === "add") {
          return (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add account"
              onPress={() => navigation.navigate("AddAccountScreen")}
              className="items-center justify-center rounded-2xl"
              style={{
                width: 60,
                height: 130,
                backgroundColor: COLORS.gray100,
                borderWidth: 2,
                borderColor: COLORS.border,
                borderStyle: "dashed",
              }}
            >
              <MaterialCommunityIcons
                name="plus"
                size={28}
                color={COLORS.gray400}
              />
            </TouchableOpacity>
          );
        }
        return <AccountCard account={item}  colors={COLORS} />;
      }}
    />
  )}
</View>
        

        {/* Recent Transactions */}
        <View className="mt-6 px-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text
              className="text-base font-bold"
              style={{ color: COLORS.textPrimary }}
            >
              Recent Transactions
            </Text>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => navigation.navigate("TransactionsScreen")}
            >
              <Text
                className="text-sm font-semibold"
                style={{ color: COLORS.link }}
              >
                View All
              </Text>
            </TouchableOpacity>
          </View>
          

          {recentTransactions.length === 0 ? (
            <EmptyTransactions colors={COLORS}/>
          ) : (
            recentTransactions.map((txn) => (
              <TransactionItem
                key={txn.id}
                transaction={txn}
                colors={COLORS}
                onPress={() =>
                  navigation.navigate("TransactionDetailScreen", { transactionId: txn.id })
                }
              />
            ))
          )}
        </View>
      </ScrollView>

      {/* Floating Add Button */}
      <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Add transaction"
        onPress={() => navigation.navigate("AddTransactionScreen")}
        className="absolute bottom-6 right-6 w-14 h-14 rounded-full items-center justify-center"
        style={{
          backgroundColor: COLORS.primary,
          ...SHADOWS.lg,
        }}
      >
        <MaterialCommunityIcons name="plus" size={28} color="white" />
      </PressableScale>
    </View>
  );
}

// ─── Account Card ─────────────────────────────────────────────────────────────

function AccountCard({ account, colors }: { account: Account; colors: any }) {
  const money = useMoney();
  const accountColors: Record<string, string> = {
    gift_card: "#6C63FF",
    cash: "#2ECC71",
    wallet: "#F39C12",
    savings: "#3498DB",
    current: "#9B59B6",
    credit_card: "#E74C3C",
    other: "#95A5A6",
  };

  const accountIcons: Record<string, string> = {
    gift_card: "gift",
    cash: "cash",
    wallet: "wallet",
    savings: "piggy-bank",
    current: "briefcase",
    credit_card: "credit-card",
    other: "dots-horizontal",
  };

  const color = accountColors[account.type] || colors.primary;
  const icon = accountIcons[account.type] || "bank";

  return (
    <View
      className="rounded-2xl p-4"
      style={{
        width: 160,
        height: 130,
        backgroundColor: colors.surface,
        ...SHADOWS.sm,
      }}
    >
      <View className="flex-row items-center justify-between mb-3">
        <View
          className="w-9 h-9 rounded-full items-center justify-center"
          style={{ backgroundColor: color + "20" }}
        >
          <MaterialCommunityIcons name={icon as any} size={20} color={color} />
        </View>
        <Text
          className="text-xs font-semibold capitalize"
          style={{ color: colors.textSecondary }}
        >
          {account.type.replace("_", " ")}
        </Text>
      </View>
      <Text
        className="font-semibold text-sm mb-1"
        style={{ color: colors.textSecondary }}
        numberOfLines={1}
      >
        {account.name}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className="text-lg font-bold"
        style={{ color: account.currentBalance < 0 ? colors.expense : colors.textPrimary, fontVariant: ["tabular-nums"] }}
      >
        {money(account.currentBalance, { currency: account.currency })}
      </Text>
    </View>
  );
}

// ─── Transaction Item ─────────────────────────────────────────────────────────

function TransactionItem({ transaction, colors, onPress }: { transaction: TransactionWithMeta; colors: any; onPress: () => void }) {
  const money = useMoney();
  const { colors: COLORS } = useThemeStore();

  const typeColors: Record<string, string> = {
    income: colors.income,
    expense: colors.expense,
    investment: colors.investment,
    self_transfer: colors.transfer,
  };

  const typeIcons: Record<string, string> = {
    income: "arrow-down-circle",
    expense: "arrow-up-circle",
    investment: "trending-up",
    self_transfer: "swap-horizontal",
  };

  const color = transaction.categoryColor || typeColors[transaction.type] || colors.primary;
  const icon = transaction.categoryIcon || typeIcons[transaction.type] || "circle";
  const isIncome = transaction.type === "income";

  return (
    <PressableScale accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center rounded-2xl p-4 mb-3"
      style={{ backgroundColor: colors.surface, ...SHADOWS.sm }}
    >
      <View
        className="w-10 h-10 rounded-full items-center justify-center mr-3"
        style={{ backgroundColor: color + "20" }}
      >
        <MaterialCommunityIcons name={icon as any} size={20} color={color} />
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
        style={{ color: isIncome ? colors.income : colors.expense, fontVariant: ["tabular-nums"] }}
      >
        {money(isIncome ? transaction.amount : -transaction.amount, { signed: true, currency: transaction.accountCurrency })}
      </Text>
    </PressableScale>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyTransactions({ colors }: { colors: any }) {
  return (
    <View className="items-center py-10">
      <MaterialCommunityIcons
        name="receipt"
        size={48}
        color={colors.gray300}
      />
      <Text
        className="text-base font-semibold mt-3"
        style={{ color: colors.textSecondary }}
      >
        No transactions yet
      </Text>
      <Text
        className="text-sm text-center mt-1"
        style={{ color: colors.textMuted }}
      >
        Tap the + button to add your first transaction
      </Text>
    </View>
  );
}