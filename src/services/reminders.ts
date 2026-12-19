import { Platform } from "react-native";
import { getItemDueDate, getRecurringItems } from "../database/queries/recurring";
import { getFirstUser } from "../database/queries/users";
import { usePrivacyStore } from "../store/usePrivacyStore";
import { formatMoney } from "../utils";
import { getUpcomingDates, toMoment } from "../utils/recurring";
import * as Notifications from "./localNotifications";

const CHANNEL_ID = "recurring";
/** iOS keeps at most 64 scheduled notifications. */
const MAX_SCHEDULED = 50;
const MAX_PER_ITEM = 12;

// One notification per item and date, so a settled date can be left out.
const ID_PREFIX = "recurring:";
const toId = (itemId: string, date: string) => `${ID_PREFIX}${itemId}:${date}`;

export const isReminder = (notificationId: string): boolean => notificationId.startsWith(ID_PREFIX);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Android asks for permission only once a channel exists. */
const createChannel = async (): Promise<void> => {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Recurring reminders",
    importance: Notifications.AndroidImportance.HIGH,
  });
};

const updateSchedule = async (): Promise<void> => {
  const user = getFirstUser();
  const items = user ? getRecurringItems(user.id) : [];
  const now = new Date();
  const { isHidden } = usePrivacyStore.getState();

  const reminders = items
    .filter((item) => item.isActive)
    .flatMap((item) =>
      getUpcomingDates(item, now, MAX_PER_ITEM).map((date) => ({
        id: toId(item.id, date),
        at: toMoment(date, item.remindTime),
        item,
      }))
    )
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);

  // Clean up first, so that a failure to schedule can't leave an old reminder behind.
  const wanted = new Set(reminders.map(({ id }) => id));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (isReminder(identifier) && !wanted.has(identifier)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }

  // Take away notifications already shown for something since added, skipped or deleted.
  const due = new Set(
    items.flatMap((item) => {
      const date = getItemDueDate(item);
      return date ? [toId(item.id, date)] : [];
    })
  );
  for (const { request } of await Notifications.getPresentedNotificationsAsync()) {
    if (isReminder(request.identifier) && !due.has(request.identifier)) {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }

  if (reminders.length > 0) await createChannel();
  for (const { id, at, item } of reminders) {
    // Scheduling an identifier again replaces it, so its text stays up to date.
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title: `${item.title} is due`,
        body: isHidden
          ? "Tap to add or skip it."
          : `${formatMoney(item.amount, { currency: item.accountCurrency })} · Tap to add or skip it.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: CHANNEL_ID,
      },
    });
  }
};

let lastSync: Promise<void> = Promise.resolve();

/**
 * Makes the phone's scheduled reminders match the recurring items. Call it after any
 * change to them. Runs one at a time, and a failure never gets in the way of saving.
 */
export const syncReminders = (): Promise<void> => {
  lastSync = lastSync
    .then(updateSchedule)
    .catch((error) => console.error("Failed to schedule reminders:", error));
  return lastSync;
};

export const hasReminderPermission = async (): Promise<boolean> =>
  (await Notifications.getPermissionsAsync()).granted;

/** Asks if the phone still allows asking. Returns whether reminders can be shown. */
export const requestReminderPermission = async (): Promise<boolean> => {
  await createChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return current.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
};
