import { View, Text, ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { useMonthStartStore } from "../../store/useMonthStartStore";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";

const WEEKS = [0, 7, 14, 21].map((first) =>
  Array.from({ length: 7 }, (_, i) => first + i + 1)
);

export default function MonthStartScreen() {
  const navigation = useNavigation();
  const { colors: COLORS } = useThemeStore();
  const { startDay, setStartDay } = useMonthStartStore();

  const handleSelect = async (day: number) => {
    await setStartDay(day);
    navigation.goBack();
  };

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
            Month starts on
          </Text>
        </View>
      </ScreenHeader>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text className="text-sm mb-4" style={{ color: COLORS.textSecondary }}>
          Choose the day your month begins, such as your payday.
        </Text>
        <View
          className="rounded-2xl p-3"
          style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
        >
          {WEEKS.map((days) => (
            <View key={days[0]} className="flex-row">
              {days.map((day) => {
                const isSelected = day === startDay;
                return (
                  <View key={day} style={{ flex: 1, padding: 3 }}>
                    <PressableScale
                      scale={0.92}
                      accessibilityLabel={`Day ${day}`}
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => handleSelect(day)}
                      className="items-center justify-center rounded-xl"
                      style={{
                        height: 44,
                        backgroundColor: isSelected ? COLORS.primary : COLORS.gray100,
                      }}
                    >
                      <Text
                        className="text-sm font-semibold"
                        style={{
                          color: isSelected ? COLORS.textWhite : COLORS.textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {day}
                      </Text>
                    </PressableScale>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
