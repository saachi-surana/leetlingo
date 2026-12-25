import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** A small tap in the hand. The phone's own settings decide whether it is felt. */
export function feel(what: 'right' | 'wrong' | 'done'): void {
  if (Platform.OS === 'web') return;
  const work =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(what === 'wrong' ? Haptics.AndroidHaptics.Reject : Haptics.AndroidHaptics.Confirm)
      : what === 'right'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : Haptics.notificationAsync(what === 'done' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  work.catch(() => {});
}
