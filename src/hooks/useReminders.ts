import { useCallback, useEffect } from "react";
import { AppState } from "react-native";
import { navigationRef } from "../navigation";
import {
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  useLastNotificationResponse,
} from "../services/localNotifications";
import { isReminder, syncReminders } from "../services/reminders";
import { usePrivacyStore } from "../store/usePrivacyStore";

/**
 * Keeps reminders scheduled, and opens the Recurring screen when one is tapped.
 * Returns a function to call once navigation is ready, for a tap that started the app.
 */
export const useReminders = (isReady: boolean) => {
  useEffect(() => {
    if (!isReady) return;
    syncReminders();
    // Hiding amounts hides them in reminders too.
    const stopWatching = usePrivacyStore.subscribe(syncReminders);
    // Only the next few dates are scheduled, so add more as time passes.
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") syncReminders();
    });
    return () => {
      stopWatching();
      appState.remove();
    };
  }, [isReady]);

  const response = useLastNotificationResponse();

  const openTapped = useCallback(() => {
    if (
      !response ||
      response.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER ||
      !isReminder(response.notification.request.identifier) ||
      !navigationRef.isReady()
    ) {
      return;
    }
    clearLastNotificationResponse(); // otherwise it opens again on the next start
    (navigationRef as any).navigate("MainApp", {
      screen: "Home",
      params: { screen: "RecurringScreen", initial: false },
    });
  }, [response]);

  useEffect(openTapped, [openTapped]);

  return openTapped;
};
