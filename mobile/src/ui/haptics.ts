import * as Haptics from 'expo-haptics';

/** Small vibrations for key moments. Never throws: on devices without a vibration motor they do nothing. */
const safe = (fn: () => Promise<void>) => {
  try {
    fn().catch(() => {});
  } catch {
    /* ignore */
  }
};

export const haptics = {
  tap: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => safe(() => Haptics.selectionAsync()),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warn: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
