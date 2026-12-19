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
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS, ACCOUNT_TYPES, CURRENCIES } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { createAccount, updateAccount } from "../../database/queries/accounts";
import { useUserStore } from "../../store/useUserStore";
import { HomeStackParamList } from "../../types";
import { getDatabase } from "../../database/db";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";
import { hapticSuccess } from "../../utils/haptics";

type RouteType = RouteProp<HomeStackParamList, "EditAccountScreen">;

export default function AddAccountScreen() {
  const navigation = useNavigation();
  const { colors: COLORS } = useThemeStore();
  const route = useRoute<RouteType>();
  const { user, loadAccounts } = useUserStore();

  const accountId = (route.params as any)?.accountId;
  const isEditing = !!accountId;

  const [name, setName] = useState("");
  const [selectedType, setSelectedType] = useState("savings");
  const [openingBalance, setOpeningBalance] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("INR");
  const [loading, setLoading] = useState(false);

  // load existing account data if editing
  useEffect(() => {
    if (isEditing) {
      try {
        const db = getDatabase();
        const row = db.getFirstSync<any>(
          `SELECT * FROM accounts WHERE id = ?`,
          [accountId]
        );
        if (row) {
          setName(row.name);
          setSelectedType(row.type);
          setOpeningBalance(row.current_balance.toString());
          setSelectedCurrency(row.currency);
        }
      } catch (error) {
        Alert.alert("Error", "Could not load account details.");
      }
    }
  }, [accountId]);

  const handleSave = () => {
  if (!name.trim()) {
    Alert.alert("Missing Name", "Please enter an account name.");
    return;
  }

  const balance = parseFloat(openingBalance) || 0;

  try {
    setLoading(true);

    if (isEditing) {
      // when editing, only update name, type, currency
      // current_balance is updated separately via transactions
      updateAccount(accountId, {
        name: name.trim(),
        type: selectedType as any,
        totalAmount: balance,
        currentBalance: balance,
        currency: selectedCurrency,
        isActive: true,
      });
    } else {
      // when creating, set both total and current to opening balance
      createAccount({
        userId: user!.id,
        name: name.trim(),
        type: selectedType as any,
        totalAmount: balance,
        currentBalance: balance,
        currency: selectedCurrency,
        isActive: true,
      });
    }

    loadAccounts();
    hapticSuccess();
    navigation.goBack();
  } catch (error) {
    Alert.alert("Error", "Could not save account. Please try again.");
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
            {isEditing ? "Edit Account" : "Add Account"}
          </Text>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Account Name */}
        <SectionCard title="Account Name" colors={COLORS}>
          <View
            className="flex-row items-center rounded-xl px-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <MaterialCommunityIcons
              name="bank-outline"
              size={20}
              color={COLORS.gray400}
            />
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. HDFC Savings"
              placeholderTextColor={COLORS.textMuted}
              className="flex-1 py-3 px-2 text-base"
              style={{ color: COLORS.textPrimary }}
            />
          </View>
        </SectionCard>

        {/* Account Type */}
        <SectionCard title="Account Type" colors={COLORS}>
          <View className="flex-row flex-wrap gap-2">
            {ACCOUNT_TYPES.map((type) => {
              const isSelected = selectedType === type.value;
              return (
                <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                  key={type.value}
                  onPress={() => setSelectedType(type.value)}
                  className="flex-row items-center px-3 py-2 rounded-xl"
                  style={{
                    backgroundColor: isSelected
                      ? COLORS.primary
                      : COLORS.gray100,
                    borderWidth: 1,
                    borderColor: isSelected ? COLORS.primary : COLORS.border,
                  }}
                >
                  <MaterialCommunityIcons
                    name={type.icon as any}
                    size={16}
                    color={isSelected ? "white" : COLORS.gray500}
                  />
                  <Text
                    className="text-sm font-semibold ml-1"
                    style={{
                      color: isSelected ? "white" : COLORS.textSecondary,
                    }}
                  >
                    {type.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </SectionCard>

        {/* Balance */}
<SectionCard title={isEditing ? "Current Balance" : "Opening Balance"} colors={COLORS}>
  <View
    className="flex-row items-center rounded-xl px-3"
    style={{
      backgroundColor: isEditing ? COLORS.gray200 : COLORS.gray100,
      borderWidth: 1,
      borderColor: COLORS.border,
    }}
  >
    <Text
      className="text-base font-bold mr-1"
      style={{ color: COLORS.gray400 }}
    >
      ₹
    </Text>
    <TextInput
      value={openingBalance}
      onChangeText={setOpeningBalance}
      placeholder="0.00"
      placeholderTextColor={COLORS.textMuted}
      keyboardType="decimal-pad"
      editable={!isEditing}
      className="flex-1 py-3 px-2 text-base"
      style={{ color: isEditing ? COLORS.textMuted : COLORS.textPrimary }}
    />
    {isEditing && (
      <MaterialCommunityIcons
        name="lock"
        size={18}
        color={COLORS.gray400}
      />
    )}
  </View>
  {isEditing && (
    <Text
      className="text-xs mt-2 ml-1"
      style={{ color: COLORS.textMuted }}
    >
      Balance updates automatically via transactions
    </Text>
  )}
</SectionCard>

        {/* Currency */}
        <SectionCard title="Currency" colors={COLORS}>
          <View className="flex-row flex-wrap gap-2">
            {CURRENCIES.map((currency) => {
              const isSelected = selectedCurrency === currency.value;
              return (
                <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                  key={currency.value}
                  onPress={() => setSelectedCurrency(currency.value)}
                  className="flex-row items-center px-3 py-2 rounded-xl"
                  style={{
                    backgroundColor: isSelected
                      ? COLORS.primary
                      : COLORS.gray100,
                    borderWidth: 1,
                    borderColor: isSelected ? COLORS.primary : COLORS.border,
                  }}
                >
                  <Text
                    className="text-sm font-semibold"
                    style={{
                      color: isSelected ? "white" : COLORS.textSecondary,
                    }}
                  >
                    {currency.symbol} {currency.value}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </SectionCard>

        {/* Save Button */}
        <PressableScale accessibilityRole="button"
          onPress={handleSave}
          disabled={loading}
          className="mt-4 rounded-2xl py-4 items-center"
          style={{
            backgroundColor: loading ? COLORS.gray300 : COLORS.primary,
            ...SHADOWS.md,
          }}
        >
          <Text className="text-white text-base font-bold">
            {loading ? "Saving..." : isEditing ? "Update Account" : "Save Account"}
          </Text>
        </PressableScale>
      </ScrollView>
    </KeyboardAvoidingView>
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