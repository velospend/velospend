import {
  View,
  Text,
  FlatList,
  Alert,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback } from "react";
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { useUserStore } from "../../store/useUserStore";
import { deleteAccount } from "../../database/queries/accounts";
import { Account, HomeStackParamList } from "../../types";
import { useMoney } from "../../hooks/useMoney";
import { sumBalancesByCurrency } from "../../utils";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";
import { hapticDelete } from "../../utils/haptics";

type AccountsNavProp = StackNavigationProp<HomeStackParamList, "AccountsScreen">;

export default function AccountsScreen() {
  const money = useMoney();
  const navigation = useNavigation<AccountsNavProp>();
  const { accounts, loadAccounts } = useUserStore();
  const { colors: COLORS } = useThemeStore();

  // reload accounts every time screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadAccounts();
    }, [])
  );

  const totals = sumBalancesByCurrency(accounts);

  const handleDelete = (account: Account) => {
    Alert.alert(
      "Delete Account",
      `Are you sure you want to delete "${account.name}"? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteAccount(account.id);
            hapticDelete();
            loadAccounts();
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
              <MaterialCommunityIcons
                name="arrow-left"
                size={22}
                color={COLORS.textPrimary}
              />
            </PressableScale>
            <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>My Accounts</Text>
          </View>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Add account"
            onPress={() => navigation.navigate("AddAccountScreen")}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="plus" size={22} color={COLORS.textPrimary} />
          </PressableScale>
        </View>

        {/* Total Balance Summary */}
        <View
          className="mt-4 p-4 rounded-2xl"
          style={{ backgroundColor: COLORS.surface }}
        >
          <Text className="text-sm mb-1" style={{ color: COLORS.textSecondary }}>
            Total Balance
          </Text>
          {(totals.length > 0 ? totals : [{ currency: "INR", total: 0 }]).map((t) => (
            <Text style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }} key={t.currency} className="text-3xl font-bold">
              {money(t.total, { currency: t.currency })}
            </Text>
          ))}
          <Text className="text-xs mt-1" style={{ color: COLORS.textSecondary }}>
            Across {accounts.length} account{accounts.length !== 1 ? "s" : ""}
          </Text>
        </View>
      </ScreenHeader>

      {/* Accounts List */}
      <FlatList
        data={accounts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<EmptyAccounts colors={COLORS} />}
        renderItem={({ item }) => (
          <AccountListItem
            account={item}
            onEdit={() => navigation.navigate("EditAccountScreen", { accountId: item.id })}
            onDelete={() => handleDelete(item)}
            colors={COLORS}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      />
    </View>
  );
}

// ─── Account List Item ────────────────────────────────────────────────────────

interface AccountListItemProps {
  account: Account;
  onEdit: () => void;
  onDelete: () => void;
  colors: any;
}

function AccountListItem({ account, onEdit, onDelete, colors }: AccountListItemProps) {
  const money = useMoney();
  const accountColors: Record<string, string> = {
    cash: "#2ECC71",
    wallet: "#F39C12",
    savings: "#3498DB",
    current: "#9B59B6",
    credit_card: "#E74C3C",
    gift_card: "#FF6584",
    other: "#95A5A6",
  };

  const accountIcons: Record<string, string> = {
    cash: "cash",
    wallet: "wallet",
    savings: "piggy-bank",
    current: "briefcase",
    credit_card: "credit-card",
    gift_card: "gift",
    other: "dots-horizontal",
  };

  const color = accountColors[account.type] || colors.primary;
  const icon = accountIcons[account.type] || "bank";

  const change = account.currentBalance - account.totalAmount;
  const isPositive = change >= 0;

  return (
    <View
      className="rounded-2xl p-4"
      style={{ backgroundColor: colors.surface, ...SHADOWS.sm }}
    >
      <View className="flex-row items-center justify-between">
        {/* Left — icon + info */}
        <View className="flex-row items-center flex-1">
          <View
            className="w-12 h-12 rounded-2xl items-center justify-center mr-3"
            style={{ backgroundColor: color + "20" }}
          >
            <MaterialCommunityIcons
              name={icon as any}
              size={24}
              color={color}
            />
          </View>
          <View className="flex-1">
            <Text
              className="text-base font-bold"
              style={{ color: colors.textPrimary }}
            >
              {account.name}
            </Text>
            <Text
              className="text-xs mt-0.5"
              style={{ color: colors.textMuted }}
            >
              <Text className="capitalize">{account.type.replace("_", " ")}</Text> · {account.currency}
            </Text>
            {/* Balance change since opening */}
            {change !== 0 && (
              <View className="flex-row items-center mt-0.5">
                <MaterialCommunityIcons
                  name={isPositive ? "trending-up" : "trending-down"}
                  size={12}
                  color={isPositive ? colors.income : colors.expense}
                />
                <Text
                  className="text-xs ml-0.5 font-semibold"
                  style={{ color: isPositive ? colors.income : colors.expense, fontVariant: ["tabular-nums"] }}
                >
                  {money(change, { signed: true, currency: account.currency })} since opening
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Right — balance + actions */}
        <View className="items-end">
          <Text
            className="text-base font-bold"
            style={{ color: colors.textPrimary, fontVariant: ["tabular-nums"] }}
          >
            {money(account.currentBalance, { currency: account.currency })}
          </Text>
          <Text
            className="text-xs mt-0.5"
            style={{ color: colors.textMuted, fontVariant: ["tabular-nums"] }}
          >
            Opening: {money(account.totalAmount, { currency: account.currency })}
          </Text>
          <View className="flex-row mt-2 gap-2">
            <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Edit ${account.name}`} hitSlop={4}
              onPress={onEdit}
              className="w-9 h-9 rounded-full items-center justify-center"
              style={{ backgroundColor: colors.primary + "20" }}
            >
              <MaterialCommunityIcons
                name="pencil"
                size={14}
                color={colors.primary}
              />
            </PressableScale>
            <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Delete ${account.name}`} hitSlop={4}
              onPress={onDelete}
              className="w-9 h-9 rounded-full items-center justify-center"
              style={{ backgroundColor: colors.error + "20" }}
            >
              <MaterialCommunityIcons
                name="trash-can"
                size={14}
                color={colors.error}
              />
            </PressableScale>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyAccounts({ colors }: { colors: any }) {
  return (
    <View className="items-center py-16">
      <MaterialCommunityIcons
        name="bank-off"
        size={56}
        color={colors.gray300}
      />
      <Text
        className="text-base font-semibold mt-4"
        style={{ color: colors.textSecondary }}
      >
        No accounts yet
      </Text>
      <Text
        className="text-sm text-center mt-1"
        style={{ color: colors.textMuted }}
      >
        Tap the + button to add your first account
      </Text>
    </View>
  );
}