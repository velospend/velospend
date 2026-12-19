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
  FlatList,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS, CATEGORY_ICONS, CATEGORY_COLORS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import { createCategory, updateCategory } from "../../database/queries/categories";
import { useUserStore } from "../../store/useUserStore";
import { CategoryType } from "../../types";
import { getDatabase } from "../../database/db";
import ScreenHeader from "../../components/common/ScreenHeader";
import BottomSheet from "../../components/common/BottomSheet";
import PressableScale from "../../components/common/PressableScale";
import { hapticSuccess } from "../../utils/haptics";

const CATEGORY_TYPES: { label: string; value: CategoryType }[] = [
  { label: "Expense", value: "expense" },
  { label: "Income", value: "income" },
  { label: "Investment", value: "investment" },
];

export default function AddCategoryScreen() {
  const navigation = useNavigation();
  const { colors: COLORS } = useThemeStore();
  const route = useRoute();
  const { user } = useUserStore();

  const categoryId = (route.params as any)?.categoryId;
  const isEditing = !!categoryId;

  const [name, setName] = useState("");
  const [selectedType, setSelectedType] = useState<CategoryType>("expense");
  const [selectedIcon, setSelectedIcon] = useState("dots-horizontal");
  const [selectedColor, setSelectedColor] = useState<string>(COLORS.primary);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [iconSearch, setIconSearch] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isEditing) return;
    try {
      const db = getDatabase();
      const row = db.getFirstSync<any>(
        `SELECT * FROM categories WHERE id = ?`,
        [categoryId]
      );
      if (row) {
        setName(row.name);
        setSelectedType(row.type);
        setSelectedIcon(row.icon);
        setSelectedColor(row.color);
      }
    } catch (error) {
      Alert.alert("Error", "Could not load category details.");
    }
  }, [categoryId]);

  const filteredIcons = iconSearch.trim()
    ? CATEGORY_ICONS.filter((i) =>
        i.label.toLowerCase().includes(iconSearch.trim().toLowerCase()) ||
        i.name.toLowerCase().includes(iconSearch.trim().toLowerCase())
      )
    : CATEGORY_ICONS;

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert("Missing Name", "Please enter a category name.");
      return;
    }

    try {
      setLoading(true);
      if (isEditing) {
        updateCategory(categoryId, {
          name: name.trim(),
          icon: selectedIcon,
          color: selectedColor,
        });
      } else {
        createCategory({
          userId: user!.id,
          name: name.trim(),
          type: selectedType,
          icon: selectedIcon,
          color: selectedColor,
          isDefault: false,
        });
      }
      hapticSuccess();
      navigation.goBack();
    } catch (error) {
      Alert.alert("Error", "Could not save category. Please try again.");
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
            {isEditing ? "Edit Category" : "Add Category"}
          </Text>
        </View>
      </ScreenHeader>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Preview */}
        <View
          className="items-center py-6 rounded-2xl mb-4"
          style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
        >
          <View
            className="w-16 h-16 rounded-2xl items-center justify-center mb-2"
            style={{ backgroundColor: selectedColor + "20" }}
          >
            <MaterialCommunityIcons
              name={selectedIcon as any}
              size={32}
              color={selectedColor}
            />
          </View>
          <Text
            className="text-base font-bold"
            style={{ color: COLORS.textPrimary }}
          >
            {name || "Category Name"}
          </Text>
        </View>

        {/* Name */}
        <SectionCard title="Category Name" colors={COLORS}>
          <View
            className="flex-row items-center rounded-xl px-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <MaterialCommunityIcons
              name="tag-outline"
              size={20}
              color={COLORS.gray400}
            />
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Groceries"
              placeholderTextColor={COLORS.textMuted}
              className="flex-1 py-3 px-2 text-base"
              style={{ color: COLORS.textPrimary }}
            />
          </View>
        </SectionCard>

        {/* Type — only for new categories */}
        {!isEditing && (
          <SectionCard title="Type" colors={COLORS}>
            <View className="flex-row gap-2">
              {CATEGORY_TYPES.map((t) => {
                const isSelected = selectedType === t.value;
                return (
                  <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                    key={t.value}
                    onPress={() => setSelectedType(t.value)}
                    className="flex-1 py-2.5 rounded-xl items-center"
                    style={{
                      backgroundColor: isSelected ? COLORS.primary : COLORS.gray100,
                      borderWidth: 1,
                      borderColor: isSelected ? COLORS.primary : COLORS.border,
                    }}
                  >
                    <Text
                      className="text-sm font-bold"
                      style={{ color: isSelected ? "white" : COLORS.textSecondary }}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </SectionCard>
        )}

        {/* Icon Picker */}
        <SectionCard title="Icon" colors={COLORS}>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => setShowIconPicker(true)}
            className="flex-row items-center rounded-xl px-3 py-3"
            style={{
              backgroundColor: COLORS.gray100,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <View
              className="w-8 h-8 rounded-lg items-center justify-center mr-3"
              style={{ backgroundColor: selectedColor + "20" }}
            >
              <MaterialCommunityIcons
                name={selectedIcon as any}
                size={18}
                color={selectedColor}
              />
            </View>
            <Text
              className="flex-1 text-sm font-semibold"
              style={{ color: COLORS.textPrimary }}
            >
              {CATEGORY_ICONS.find((i) => i.name === selectedIcon)?.label || selectedIcon}
            </Text>
            <MaterialCommunityIcons
              name="chevron-down"
              size={20}
              color={COLORS.gray400}
            />
          </TouchableOpacity>
        </SectionCard>

        {/* Color Picker */}
        <SectionCard title="Color" colors={COLORS}>
          <View className="flex-row flex-wrap gap-3">
            {CATEGORY_COLORS.map((color) => {
              const isSelected = selectedColor === color;
              return (
                <PressableScale scale={0.92} accessibilityRole="button" accessibilityLabel={`Color ${color}`} accessibilityState={{ selected: isSelected }}
                  key={color}
                  onPress={() => setSelectedColor(color)}
                  className="w-9 h-9 rounded-full items-center justify-center"
                  style={{
                    backgroundColor: color,
                    borderWidth: isSelected ? 3 : 0,
                    borderColor: "white",
                    shadowColor: color,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: isSelected ? 0.6 : 0,
                    shadowRadius: 4,
                    elevation: isSelected ? 4 : 0,
                  }}
                >
                  {isSelected && (
                    <MaterialCommunityIcons name="check" size={16} color="white" />
                  )}
                </PressableScale>
              );
            })}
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
            {loading ? "Saving..." : isEditing ? "Update Category" : "Save Category"}
          </Text>
        </PressableScale>
      </ScrollView>

      {/* Icon Picker Modal */}
      <BottomSheet visible={showIconPicker} title="Pick an Icon" onClose={() => setShowIconPicker(false)}>

            {/* Search */}
            <View className="px-5 mb-3">
              <View
                className="flex-row items-center rounded-xl px-3"
                style={{
                  backgroundColor: COLORS.gray100,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                }}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={20}
                  color={COLORS.gray400}
                />
                <TextInput
                  value={iconSearch}
                  onChangeText={setIconSearch}
                  placeholder="Search icons..."
                  placeholderTextColor={COLORS.textMuted}
                  className="flex-1 py-2.5 px-2 text-sm"
                  style={{ color: COLORS.textPrimary }}
                />
              </View>
            </View>

            {/* Icon Grid */}
            <FlatList
              data={filteredIcons}
              keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
              keyExtractor={(item) => item.name}
              numColumns={5}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected = selectedIcon === item.name;
                return (
                  <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setSelectedIcon(item.name);
                      setShowIconPicker(false);
                      setIconSearch("");
                    }}
                    className="flex-1 items-center py-3 m-1 rounded-xl"
                    style={{
                      backgroundColor: isSelected
                        ? selectedColor + "20"
                        : COLORS.gray100,
                      borderWidth: isSelected ? 1.5 : 0,
                      borderColor: selectedColor,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={item.name as any}
                      size={24}
                      color={isSelected ? selectedColor : COLORS.gray500}
                    />
                    <Text
                      className="text-xs mt-1 text-center"
                      style={{
                        color: isSelected ? selectedColor : COLORS.textMuted,
                      }}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({
  title,
  children,
  colors,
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