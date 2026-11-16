import * as Haptics from 'expo-haptics';

import { useSettingsStore } from '@/store/settings-store';

function hapticsAllowed(): boolean {
  return useSettingsStore.getState().hapticsEnabled;
}

export function tapFeedback(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  if (!hapticsAllowed()) return;
  Haptics.impactAsync(style).catch(() => {});
}

export function successFeedback(): void {
  if (!hapticsAllowed()) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function errorFeedback(): void {
  if (!hapticsAllowed()) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}
