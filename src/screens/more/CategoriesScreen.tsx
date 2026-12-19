import { useCallback } from "react";
import {
  View,
  Text,
  SectionList,
  Alert,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { getCategoriesByUser, deleteCategory, countTransactionsByCategory } from "../../database/queries/categories";
import { useUserStore } from "../../store/useUserStore";
import { Category, HomeStackParamList } from "../../types";
import ScreenHeader from "../../components/common/ScreenHeader";
import PressableScale from "../../components/common/PressableScale";
import { hapticDelete } from "../../utils/haptics";

type CategoriesNavProp = StackNavigationProp<HomeStackParamList, "CategoriesScreen">;

export default function CategoriesScreen() {
  const navigation = useNavigation<CategoriesNavProp>();
  const { colors: COLORS } = useThemeStore();
  const { user } = useUserStore();
  const [sections, setSections] = useState<{ title: string; data: Category[] }[]>([]);

  const loadCategories = useCallback(() => {
    if (!user) return;
    const all = getCategoriesByUser(user.id);

    const expense = all.filter((c) => c.type === "expense");
    const income = all.filter((c) => c.type === "income");
    const investment = all.filter((c) => c.type === "investment");

    setSections([
      { title: "Expense", data: expense },
      { title: "Income", data: income },
      { title: "Investment", data: investment },
    ]);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
    }, [loadCategories])
  );

  const handleDelete = (category: Category) => {
    if (category.isDefault) {
      Alert.alert("Cannot Delete", "Default categories cannot be deleted.");
      return;
    }
    const count = countTransactionsByCategory(category.id);
    const message =
      count > 0
        ? `This will also permanently delete ${count} transaction${count === 1 ? "" : "s"} in "${category.name}". Your account balances won't change.`
        : `Are you sure you want to delete "${category.name}"?`;

    Alert.alert(
      "Delete Category",
      message,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteCategory(category.id);
            hapticDelete();
            loadCategories();
          },
        },
      ]
    );
  };

  const TYPE_COLORS: Record<string, string> = {
    Expense: COLORS.expense,
    Income: COLORS.income,
    Investment: COLORS.investment,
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
              <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.textPrimary} />
            </PressableScale>
            <Text className="text-xl font-bold" style={{ color: COLORS.textPrimary }}>Categories</Text>
          </View>
          <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel="Add category"
            onPress={() => navigation.navigate("AddCategoryScreen")}
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.gray200 }}
          >
            <MaterialCommunityIcons name="plus" size={22} color={COLORS.textPrimary} />
          </PressableScale>
        </View>
      </ScreenHeader>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View className="flex-row items-center mb-2 mt-2">
            <View
              className="px-3 py-1 rounded-full mr-2"
              style={{ backgroundColor: TYPE_COLORS[section.title] + "20" }}
            >
              <Text
                className="text-xs font-bold"
                style={{ color: TYPE_COLORS[section.title] }}
              >
                {section.title}
              </Text>
            </View>
            <View
              className="flex-1 h-px"
              style={{ backgroundColor: COLORS.border }}
            />
            <Text
              className="text-xs ml-2"
              style={{ color: COLORS.textMuted }}
            >
              {section.data.length} categories
            </Text>
          </View>
        )}
        renderSectionFooter={() => <View style={{ height: 12 }} />}
        renderItem={({ item, index, section }) => (
          <CategoryItem
            category={item}
            isLast={index === section.data.length - 1}
            onEdit={() =>
              navigation.navigate("EditCategoryScreen", { categoryId: item.id })
            }
            onDelete={() => handleDelete(item)}
            colors={COLORS}
          />
        )}
      />
    </View>
  );
}

// ─── Category Item ────────────────────────────────────────────────────────────

function CategoryItem({
  category,
  isLast,
  onEdit,
  onDelete,
  colors
}: {
  category: Category;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
  colors: any;
}) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        ...(!isLast
          ? { borderBottomWidth: 1, borderBottomColor: colors.border }
          : {}),
        ...(isLast ? { borderBottomLeftRadius: 16, borderBottomRightRadius: 16 } : {}),
        ...(!isLast ? {} : {}),
      }}
    >
      <View
        className="flex-row items-center px-4 py-3"
        style={{
          borderTopLeftRadius: 0,
          borderTopRightRadius: 0,
          ...SHADOWS.sm,
        }}
      >
        <View
          className="w-10 h-10 rounded-xl items-center justify-center mr-3"
          style={{ backgroundColor: category.color + "20" }}
        >
          <MaterialCommunityIcons
            name={category.icon as any}
            size={20}
            color={category.color}
          />
        </View>
        <View className="flex-1">
          <Text
            className="text-sm font-semibold"
            style={{ color: colors.textPrimary }}
          >
            {category.name}
          </Text>
          {category.isDefault && (
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Default
            </Text>
          )}
        </View>
        <View className="flex-row gap-2">
          {!category.isDefault && (
            <View className="flex-row gap-2">
              <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Edit ${category.name}`} hitSlop={4}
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
              <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Delete ${category.name}`} hitSlop={4}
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
          )}
        </View>
      </View>
    </View>
  );
}