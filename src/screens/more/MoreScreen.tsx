import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { APP_VERSION, COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { useUserStore } from "../../store/useUserStore";
import { HomeStackParamList } from "../../types";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";

type MoreNavProp = StackNavigationProp<HomeStackParamList, "MoreScreen">;

interface MenuItem {
  id: string;
  label: string;
  icon: string;
  color: string;
  screen: keyof HomeStackParamList;
}

const MENU_SECTIONS = [
  {
    title: "Finance",
    items: [
      { id: "accounts", label: "Accounts", icon: "bank", color: "#6C63FF", screen: "AccountsScreen" },
      { id: "categories", label: "Categories", icon: "tag-multiple", color: "#F39C12", screen: "CategoriesScreen" },
      // { id: "investments", label: "Investments", icon: "trending-up", color: "#2ECC71", screen: "InvestmentsScreen" },
      // { id: "recurring", label: "Recurring Reminders", icon: "bell-ring", color: "#3498DB", screen: "RecurringRemindersScreen" },
    ],
  },
  {
    title: "Account",
    items: [
      { id: "profile", label: "Profile", icon: "account-circle", color: "#9B59B6", screen: "ProfileScreen" },
      { id: "settings", label: "Settings", icon: "cog", color: "#95A5A6", screen: "SettingsScreen" },
    ],
  },
];

export default function MoreScreen() {
  const navigation = useNavigation<MoreNavProp>();
  const { colors: COLORS } = useThemeStore();
  const { user } = useUserStore();

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.background }}>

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
          <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>More</Text>
        </View>

        {/* User Info */}
        <View
          className="flex-row items-center mt-4 p-4 rounded-2xl"
          style={{ backgroundColor: COLORS.surface }}
        >
          <View
            className="w-12 h-12 rounded-full items-center justify-center mr-3"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="account" size={26} color={COLORS.textPrimary} />
          </View>
          <View>
            <Text className="text-base font-bold" style={{ color: COLORS.textPrimary }}>
              {user?.name || "Guest"}
            </Text>
            <Text className="text-xs" style={{ color: COLORS.textSecondary }}>
              {user?.email || "Tap Profile to update your info"}
            </Text>
          </View>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        {MENU_SECTIONS.map((section) => (
          <View key={section.title} className="mb-6">
            <Text
              className="text-xs font-bold uppercase mb-2 ml-1"
              style={{ color: COLORS.textMuted, letterSpacing: 1 }}
            >
              {section.title}
            </Text>
            <View
              className="rounded-2xl overflow-hidden"
              style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
            >
              {section.items.map((item, index) => (
                <TouchableOpacity accessibilityRole="button"
                  key={item.id}
                  onPress={() => navigation.navigate(item.screen as any)}
                  className="flex-row items-center px-4 py-4"
                  style={{
                    borderBottomWidth: index < section.items.length - 1 ? 1 : 0,
                    borderBottomColor: COLORS.border,
                  }}
                >
                  <View
                    className="w-9 h-9 rounded-xl items-center justify-center mr-3"
                    style={{ backgroundColor: item.color + "20" }}
                  >
                    <MaterialCommunityIcons
                      name={item.icon as any}
                      size={20}
                      color={item.color}
                    />
                  </View>
                  <Text
                    className="flex-1 text-sm font-semibold"
                    style={{ color: COLORS.textPrimary }}
                  >
                    {item.label}
                  </Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color={COLORS.gray400}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        {/* App Version */}
        <Text
          className="text-center text-xs mt-2"
          style={{ color: COLORS.textMuted }}
        >
          VeloSpend v{APP_VERSION}
        </Text>
      </ScrollView>
    </View>
  );
}