import * as Haptics from "expo-haptics";

// Haptics are a bonus: never let a device or build without them break an action.
const play = (effect: () => Promise<void>) => {
  try {
    effect().catch(() => {});
  } catch {}
};

/** Something the user made was saved. */
export const hapticSuccess = () =>
  play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

/** Something was deleted. */
export const hapticDelete = () =>
  play(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
