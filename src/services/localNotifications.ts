// The local half of expo-notifications. Its main entry also sets up push messages,
// which this app doesn't use and which stop Expo Go from starting on Android.
export { cancelScheduledNotificationAsync } from "expo-notifications/build/cancelScheduledNotificationAsync";
export { dismissNotificationAsync } from "expo-notifications/build/dismissNotificationAsync";
export { getAllScheduledNotificationsAsync } from "expo-notifications/build/getAllScheduledNotificationsAsync";
export { getPresentedNotificationsAsync } from "expo-notifications/build/getPresentedNotificationsAsync";
export { AndroidImportance } from "expo-notifications/build/NotificationChannelManager.types";
export {
  getPermissionsAsync,
  requestPermissionsAsync,
} from "expo-notifications/build/NotificationPermissions";
export { SchedulableTriggerInputTypes } from "expo-notifications/build/Notifications.types";
export {
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
} from "expo-notifications/build/NotificationsEmitter";
export { setNotificationHandler } from "expo-notifications/build/NotificationsHandler";
export { scheduleNotificationAsync } from "expo-notifications/build/scheduleNotificationAsync";
export { setNotificationChannelAsync } from "expo-notifications/build/setNotificationChannelAsync";
export { useLastNotificationResponse } from "expo-notifications/build/useLastNotificationResponse";
