import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import {
  addRecurringItem,
  getItemDueDate,
  getRecurringItems,
  skipRecurringItem,
} from "../database/queries/recurring";
import { useTransactionStore } from "../store/useTransactionStore";
import { useUserStore } from "../store/useUserStore";
import { HomeStackParamList, RecurringItemWithMeta } from "../types";
import { syncReminders } from "../services/reminders";
import { hapticSuccess } from "../utils/haptics";
import { isCurrentSettled } from "../utils/recurring";
import { useMoney } from "./useMoney";

const REFRESH_MS = 30_000;
/** Once a card is gone the next one moves under the finger: ignore a double tap. */
const PAUSE_AFTER_CHOICE_MS = 700;
const SPAN = { weekly: "week", monthly: "month", yearly: "year" };

export interface DueItem {
  item: RecurringItemWithMeta;
  dueDate: string;
}

/** Recurring items for the focused screen, and what can be done with them. */
export const useRecurring = () => {
  const navigation = useNavigation<StackNavigationProp<HomeStackParamList>>();
  const money = useMoney();
  const { user, loadAccounts } = useUserStore();
  const { loadRecentTransactions } = useTransactionStore();
  const [items, setItems] = useState<RecurringItemWithMeta[]>([]);

  const lastChoice = useRef(0);

  const isDoubleTap = () => Date.now() - lastChoice.current < PAUSE_AFTER_CHOICE_MS;

  const refresh = useCallback(() => {
    if (user) setItems(getRecurringItems(user.id));
  }, [user]);

  // Items also become due while the screen is open or the app is in the background.
  useFocusEffect(
    useCallback(() => {
      refresh();
      const timer = setInterval(refresh, REFRESH_MS);
      const appState = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => {
        clearInterval(timer);
        appState.remove();
      };
    }, [refresh])
  );

  const due = useMemo(
    () =>
      items
        .flatMap((item): DueItem[] => {
          const dueDate = getItemDueDate(item);
          return dueDate ? [{ item, dueDate }] : [];
        })
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [items]
  );

  const editFirst = (item: RecurringItemWithMeta) => {
    if (isDoubleTap()) return;
    navigation.navigate("AddTransactionScreen", { recurringId: item.id });
  };

  const add = (item: RecurringItemWithMeta, dueDate: string | null) => {
    if (isDoubleTap()) return;
    // Its account or category was deleted, so the user has to choose another.
    if (item.isAccountDeleted || !item.categoryId) {
      editFirst(item);
      return;
    }
    try {
      if (addRecurringItem(item.id, dueDate)) {
        hapticSuccess();
        loadAccounts();
        if (user) loadRecentTransactions(user.id);
        syncReminders();
      }
    } catch (error) {
      Alert.alert("Error", "Could not add the transaction. Please try again.");
    }
    lastChoice.current = Date.now();
    refresh();
  };

  const addNow = (item: RecurringItemWithMeta) => {
    const settled = isCurrentSettled(item, new Date())
      ? `This ${SPAN[item.frequency]}'s is already done. Add another one`
      : "Add it";
    Alert.alert(
      item.title,
      `${settled} with today's date? ${money(item.amount, { currency: item.accountCurrency })} · ${item.accountName}`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Add", onPress: () => add(item, null) },
      ]
    );
  };

  const skip = (item: RecurringItemWithMeta, dueDate: string) => {
    if (isDoubleTap()) return;
    skipRecurringItem(item.id, dueDate);
    syncReminders();
    lastChoice.current = Date.now();
    refresh();
  };

  return { items, due, add, addNow, editFirst, skip };
};
