import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { formatMoney } from "../../utils";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";

export default function SimpleInterestScreen() {
  const navigation = useNavigation();
  const { colors: COLORS } = useThemeStore();

  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("");
  const [time, setTime] = useState("");
  const [timeUnit, setTimeUnit] = useState<"years" | "months">("years");
  const [result, setResult] = useState<{
    interest: number;
    totalAmount: number;
  } | null>(null);

  const calculate = () => {
    const p = parseFloat(principal);
    const r = parseFloat(rate);
    let t = parseFloat(time);

    if (!p || !r || !t) return;

    if (timeUnit === "months") t = t / 12;

    const interest = (p * r * t) / 100;
    const totalAmount = p + interest;

    setResult({ interest, totalAmount });
  };

  const reset = () => {
    setPrincipal("");
    setRate("");
    setTime("");
    setResult(null);
  };

  const color = COLORS.transfer;

  return (
    <KeyboardAvoidingView
      className="flex-1"
      style={{ backgroundColor: COLORS.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >

      {/* Header */}
      <ScreenHeader className="px-5 pb-3" style={{ backgroundColor: COLORS.background }}>
        <View className="flex-row items-center">
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            className="w-11 h-11 rounded-full items-center justify-center mr-3"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.textPrimary} />
          </PressableScale>
          <View>
            <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>Simple Interest</Text>
            <Text className="text-xs" style={{ color: COLORS.textSecondary }}>SI = (P × R × T) / 100</Text>
          </View>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Result Card */}
        {result && (
          <View
            className="rounded-2xl p-5 mb-4 items-center"
            style={{ backgroundColor: color + "15", borderWidth: 1, borderColor: color + "30" }}
          >
            <Text className="text-sm font-semibold mb-1" style={{ color: COLORS.textSecondary }}>
              Total Amount
            </Text>
            <Text className="text-4xl font-bold mb-3" style={{ color, fontVariant: ["tabular-nums"] }}>
              {formatMoney(result.totalAmount)}
            </Text>
            <View className="flex-row gap-6">
              <View className="items-center">
                <Text className="text-xs" style={{ color: COLORS.textMuted }}>Principal</Text>
                <Text className="text-sm font-bold" style={{ color: COLORS.textPrimary, fontVariant: ["tabular-nums"] }}>
                  {formatMoney(parseFloat(principal))}
                </Text>
              </View>
              <View className="items-center">
                <Text className="text-xs" style={{ color: COLORS.textMuted }}>Interest</Text>
                <Text className="text-sm font-bold" style={{ color, fontVariant: ["tabular-nums"] }}>
                  {formatMoney(result.interest)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Inputs */}
        <View
          className="rounded-2xl p-4 mb-4"
          style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
        >
          <CalcInput
            label="Principal Amount (₹)"
            value={principal}
            onChangeText={setPrincipal}
            placeholder="e.g. 10000"
            colors={COLORS}
          />
          <CalcInput
            label="Rate of Interest (% per year)"
            value={rate}
            onChangeText={setRate}
            placeholder="e.g. 8"
            colors={COLORS}
          />

          {/* Time with unit toggle */}
          <Text className="text-sm font-semibold mb-2" style={{ color: COLORS.textSecondary }}>
            Time Period
          </Text>
          <View className="flex-row gap-3 mb-3">
            <View
              className="flex-1 flex-row items-center rounded-xl px-3"
              style={{
                backgroundColor: COLORS.gray100,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <TextInput
                value={time}
                onChangeText={setTime}
                placeholder="e.g. 2"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
                className="flex-1 py-3 text-base"
                style={{ color: COLORS.textPrimary }}
              />
            </View>
            <View
              className="flex-row rounded-xl overflow-hidden"
              style={{ backgroundColor: COLORS.gray100 }}
            >
              {(["years", "months"] as const).map((unit) => (
                <TouchableOpacity accessibilityRole="button"
                  key={unit}
                  onPress={() => setTimeUnit(unit)}
                  className="px-3 py-2 items-center justify-center"
                  style={{
                    backgroundColor: timeUnit === unit ? COLORS.primary : "transparent",
                  }}
                >
                  <Text
                    className="text-xs font-bold capitalize"
                    style={{ color: timeUnit === unit ? "white" : COLORS.textSecondary }}
                  >
                    {unit}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Buttons */}
        <View className="flex-row gap-3">
          <PressableScale accessibilityRole="button"
            onPress={reset}
            className="flex-1 py-4 rounded-2xl items-center"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text className="text-sm font-bold" style={{ color: COLORS.textSecondary }}>
              Reset
            </Text>
          </PressableScale>
          <PressableScale accessibilityRole="button"
            onPress={calculate}
            className="flex-1 py-4 rounded-2xl items-center"
            style={{ backgroundColor: COLORS.primary, ...SHADOWS.md }}
          >
            <Text className="text-white text-sm font-bold">Calculate</Text>
          </PressableScale>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function CalcInput({
  label,
  value,
  onChangeText,
  placeholder,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  colors: any;
}) {
  return (
    <View className="mb-3">
      <Text className="text-sm font-semibold mb-2" style={{ color: colors.textSecondary }}>
        {label}
      </Text>
      <View
        className="flex-row items-center rounded-xl px-3"
        style={{
          backgroundColor: colors.gray100,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType="decimal-pad"
          className="flex-1 py-3 text-base"
          style={{ color: colors.textPrimary }}
        />
      </View>
    </View>
  );
}