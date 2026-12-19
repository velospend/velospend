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

const COMPOUND_FREQUENCIES = [
  { label: "Yearly", value: 1 },
  { label: "Half-yearly", value: 2 },
  { label: "Quarterly", value: 4 },
  { label: "Monthly", value: 12 },
];

export default function CompoundInterestScreen() {
  const navigation = useNavigation();
  const { colors: COLORS } = useThemeStore();

  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("");
  const [time, setTime] = useState("");
  const [frequency, setFrequency] = useState(1);
  const [result, setResult] = useState<{
    totalAmount: number;
    interest: number;
  } | null>(null);

  const color = COLORS.link;

  const calculate = () => {
    const p = parseFloat(principal);
    const r = parseFloat(rate) / 100;
    const t = parseFloat(time);
    const n = frequency;

    if (!p || !r || !t) return;

    const totalAmount = p * Math.pow(1 + r / n, n * t);
    const interest = totalAmount - p;

    setResult({ totalAmount, interest });
  };

  const reset = () => {
    setPrincipal("");
    setRate("");
    setTime("");
    setResult(null);
  };

  return (
    <KeyboardAvoidingView
      className="flex-1"
      style={{ backgroundColor: COLORS.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >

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
            <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>Compound Interest</Text>
            <Text className="text-xs" style={{ color: COLORS.textSecondary }}>A = P(1 + r/n)^(nt)</Text>
          </View>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Result */}
        {result && (
          <View
            className="rounded-2xl p-5 mb-4 items-center"
            style={{ backgroundColor: color + "15", borderWidth: 1, borderColor: color + "30" }}
          >
            <Text className="text-sm font-semibold mb-1" style={{ color: COLORS.textSecondary }}>
              Maturity Amount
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
          <CalcInput label="Principal Amount (₹)" value={principal} onChangeText={setPrincipal} placeholder="e.g. 10000" colors={COLORS} />
          <CalcInput label="Annual Rate of Interest (%)" value={rate} onChangeText={setRate} placeholder="e.g. 8" colors={COLORS} />
          <CalcInput label="Time Period (Years)" value={time} onChangeText={setTime} placeholder="e.g. 5" colors={COLORS} />

          {/* Compounding Frequency */}
          <Text className="text-sm font-semibold mb-2" style={{ color: COLORS.textSecondary }}>
            Compounding Frequency
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {COMPOUND_FREQUENCIES.map((f) => (
              <TouchableOpacity accessibilityRole="button"
                key={f.value}
                onPress={() => setFrequency(f.value)}
                className="px-3 py-2 rounded-xl"
                style={{
                  backgroundColor: frequency === f.value ? COLORS.primary : COLORS.gray100,
                  borderWidth: 1,
                  borderColor: frequency === f.value ? COLORS.primary : COLORS.border,
                }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: frequency === f.value ? "white" : COLORS.textSecondary }}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View className="flex-row gap-3">
          <PressableScale accessibilityRole="button"
            onPress={reset}
            className="flex-1 py-4 rounded-2xl items-center"
            style={{ backgroundColor: COLORS.gray100, borderWidth: 1, borderColor: COLORS.border }}
          >
            <Text className="text-sm font-bold" style={{ color: COLORS.textSecondary }}>Reset</Text>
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

function CalcInput({ label, value, onChangeText, placeholder, colors }: any) {
  return (
    <View className="mb-3">
      <Text className="text-sm font-semibold mb-2" style={{ color: colors.textSecondary }}>{label}</Text>
      <View
        className="flex-row items-center rounded-xl px-3"
        style={{ backgroundColor: colors.gray100, borderWidth: 1, borderColor: colors.border }}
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