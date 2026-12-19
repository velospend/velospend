import { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  TextInput,
  StatusBar,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../constants";
import { useThemeStore } from "../../store/useThemeStore";
import BottomSheet from "./BottomSheet";

export interface ModalOption {
  id: string;
  label: string;
  subtitle?: string;
  icon?: string;
  color?: string;
}

interface ModalSelectorProps {
  visible: boolean;
  title: string;
  options: ModalOption[];
  selectedId?: string;
  onSelect: (option: ModalOption) => void;
  onClose: () => void;
  /** Extra options behind a "Show …" row. Searching looks through them too. */
  collapsed?: { options: ModalOption[]; noun: string };
}

const TOGGLE_ID = "__toggle__";

export default function ModalSelector({
  visible,
  title,
  options,
  selectedId,
  onSelect,
  onClose,
  collapsed,
}: ModalSelectorProps) {
  const { colors: COLORS } = useThemeStore();
  const [search, setSearch] = useState("");

  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (visible) setExpanded(!!collapsed?.options.some((o) => o.id === selectedId));
  }, [visible]);

  const filtered = useMemo(() => {
    const extra = collapsed?.options ?? [];
    const query = search.trim().toLowerCase();
    if (query) {
      return [...options, ...extra].filter((o) => o.label.toLowerCase().includes(query));
    }
    if (extra.length === 0) return options;
    const toggle: ModalOption = {
      id: TOGGLE_ID,
      label: expanded
        ? `Hide ${collapsed!.noun}`
        : `Show ${collapsed!.noun} (${extra.length})`,
    };
    return expanded ? [...options, toggle, ...extra] : [...options, toggle];
  }, [search, options, collapsed, expanded]);

  return (
    <BottomSheet visible={visible} title={title} onClose={() => { setSearch(""); onClose(); }}>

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
                value={search}
                onChangeText={setSearch}
                placeholder="Search"
                placeholderTextColor={COLORS.textMuted}
                className="flex-1 py-2.5 px-2 text-sm"
                style={{ color: COLORS.textPrimary }}
              />
              {search.length > 0 && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear" hitSlop={12} onPress={() => setSearch("")}>
                  <MaterialCommunityIcons
                    name="close-circle"
                    size={18}
                    color={COLORS.gray400}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Options List */}
          <FlatList
            data={filtered}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
            ListEmptyComponent={
              <View className="items-center py-10">
                <MaterialCommunityIcons
                  name="magnify-close"
                  size={40}
                  color={COLORS.gray300}
                />
                <Text
                  className="text-sm mt-2"
                  style={{ color: COLORS.textMuted }}
                >
                  No results found
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              if (item.id === TOGGLE_ID) {
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    accessibilityState={{ expanded }}
                    onPress={() => setExpanded(!expanded)}
                    className="flex-row items-center py-4"
                  >
                    <MaterialCommunityIcons
                      name={expanded ? "chevron-down" : "chevron-right"}
                      size={20}
                      color={COLORS.link}
                    />
                    <Text className="text-sm font-semibold ml-1" style={{ color: COLORS.link }}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              }
              const isSelected = item.id === selectedId;
              return (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={[item.label, item.subtitle].filter(Boolean).join(", ")}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    onSelect(item);
                    setSearch("");
                    onClose();
                  }}
                  className="flex-row items-center py-3"
                  style={{
                    borderBottomWidth: 1,
                    borderBottomColor: COLORS.border,
                  }}
                >
                  {item.icon && (
                    <View
                      className="w-10 h-10 rounded-xl items-center justify-center mr-3"
                      style={{
                        backgroundColor: (item.color || COLORS.primary) + "20",
                      }}
                    >
                      <MaterialCommunityIcons
                        name={item.icon as any}
                        size={20}
                        color={item.color || COLORS.primary}
                      />
                    </View>
                  )}
                  <View className="flex-1">
                    <Text
                      className="text-sm font-semibold"
                      style={{ color: COLORS.textPrimary }}
                    >
                      {item.label}
                    </Text>
                    {item.subtitle && (
                      <Text
                        className="text-xs mt-0.5"
                        style={{ color: COLORS.textMuted }}
                      >
                        {item.subtitle}
                      </Text>
                    )}
                  </View>
                  {isSelected && (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={20}
                      color={COLORS.primary}
                    />
                  )}
                </TouchableOpacity>
              );
            }}
          />
      </BottomSheet>
  );
}