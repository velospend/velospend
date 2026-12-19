import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SHADOWS } from "../../constants";
import { getArchivedTransactions, restoreTransactions } from "../../database/queries/transactions";
import { useThemeStore } from "../../store/useThemeStore";
import { useUserStore } from "../../store/useUserStore";
import { HomeStackParamList, TransactionWithMeta } from "../../types";
import { groupByDate } from "../../utils/groupByDate";
import { hapticSuccess } from "../../utils/haptics";
import PressableScale from "../../components/common/PressableScale";
import ScreenHeader from "../../components/common/ScreenHeader";
import TransactionRow from "../../components/common/TransactionRow";

const plural = (count: number) => `${count} ${count === 1 ? "transaction" : "transactions"}`;

export default function ArchivedScreen() {
  const navigation = useNavigation<StackNavigationProp<HomeStackParamList, "ArchivedScreen">>();
  const { colors: COLORS } = useThemeStore();
  const { user } = useUserStore();

  const [search, setSearch] = useState("");
  const [transactions, setTransactions] = useState<TransactionWithMeta[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const load = useCallback(() => {
    if (user) setTransactions(getArchivedTransactions(user.id, search));
  }, [user, search]);

  useFocusEffect(load);

  const grouped = useMemo(() => groupByDate(transactions), [transactions]);

  const stopSelecting = () => {
    setSelecting(false);
    setSelectedIds(new Set());
  };

  const toggle = (id: string) => {
    const next = new Set(selectedIds);
    if (!next.delete(id)) next.add(id);
    setSelectedIds(next);
  };

  const restore = (ids: string[]) => {
    restoreTransactions(ids);
    hapticSuccess();
    stopSelecting();
    load();
  };

  // Restores what is listed, so a search narrows it.
  const handleRestoreAll = () => {
    Alert.alert(
      "Restore Transactions",
      `Put ${plural(transactions.length)} back in your list? Balances won't change.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Restore", onPress: () => restore(transactions.map((t) => t.id)) },
      ]
    );
  };

  const isSearching = search.trim().length > 0;
  const canRestore = !selecting || selectedIds.size > 0;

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
          <Text className="flex-1 text-xl font-bold" style={{ color: COLORS.textPrimary }}>
            Archived
          </Text>
          {(transactions.length > 0 || selecting) && (
            <TouchableOpacity
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => (selecting ? stopSelecting() : setSelecting(true))}
            >
              <Text className="text-sm font-bold" style={{ color: COLORS.link }}>
                {selecting ? "Cancel" : "Select"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View
          className="flex-row items-center rounded-xl px-3 mt-3"
          style={{ backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border }}
        >
          <MaterialCommunityIcons name="magnify" size={18} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={(text) => {
              setSearch(text);
              setSelectedIds(new Set()); // never restore something that is out of sight
            }}
            placeholder="Search archived..."
            placeholderTextColor={COLORS.textMuted}
            className="flex-1 py-3 px-2 text-sm"
            style={{ color: COLORS.textPrimary }}
          />
          {search.length > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Clear"
              hitSlop={12}
              onPress={() => {
                setSearch("");
                setSelectedIds(new Set());
              }}
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </ScreenHeader>

      <FlatList
        data={grouped}
        keyExtractor={(day) => day.title}
        extraData={selecting ? selectedIds : null}
        contentContainerStyle={{ padding: 16, paddingBottom: 24, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center px-5">
            <MaterialCommunityIcons name="archive-outline" size={56} color={COLORS.gray300} />
            <Text
              className="text-base font-semibold mt-4"
              style={{ color: COLORS.textSecondary }}
            >
              {isSearching ? "No matches" : "Nothing archived"}
            </Text>
            {!isSearching && (
              <Text className="text-sm text-center mt-1" style={{ color: COLORS.textMuted }}>
                Archiving in Settings moves older transactions here. They still count in reports,
                planners and balances.
              </Text>
            )}
          </View>
        }
        renderItem={({ item: day }) => (
          <View className="mb-4">
            <Text
              className="text-xs font-bold uppercase mb-2"
              style={{ color: COLORS.textMuted, letterSpacing: 0.5 }}
            >
              {day.title}
            </Text>
            <View
              className="rounded-2xl"
              style={{ backgroundColor: COLORS.surface, ...SHADOWS.sm }}
            >
              {day.data.map((transaction, index) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  isLast={index === day.data.length - 1}
                  selected={selecting ? selectedIds.has(transaction.id) : undefined}
                  onPress={() =>
                    selecting
                      ? toggle(transaction.id)
                      : navigation.navigate("TransactionDetailScreen", {
                          transactionId: transaction.id,
                        })
                  }
                />
              ))}
            </View>
          </View>
        )}
      />

      {transactions.length > 0 && (
        <View className="px-4 pt-2 pb-4">
          <PressableScale
            disabled={!canRestore}
            accessibilityState={{ disabled: !canRestore }}
            onPress={() => (selecting ? restore([...selectedIds]) : handleRestoreAll())}
            className="rounded-2xl py-4 items-center"
            style={{ backgroundColor: COLORS.primary, opacity: canRestore ? 1 : 0.4 }}
          >
            <Text className="text-base font-bold" style={{ color: COLORS.textWhite }}>
              {selecting
                ? `Restore ${selectedIds.size}`
                : isSearching
                ? `Restore these ${transactions.length}`
                : `Restore all (${transactions.length})`}
            </Text>
          </PressableScale>
        </View>
      )}
    </View>
  );
}
