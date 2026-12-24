export type BackAction = 'end-selection' | 'close-overlays' | 'hide-controls' | 'leave';

/** What the Android Back button does: close what is on top of the page first, then leave the book. */
export function backPressAction(s: { hasSelection: boolean; overlayOpen: boolean; controlsVisible: boolean }): BackAction {
  if (s.hasSelection) return 'end-selection';
  if (s.overlayOpen) return 'close-overlays';
  if (s.controlsVisible) return 'hide-controls';
  return 'leave';
}

export type TapAction = 'toggle-controls' | 'close-overlays';

/** A tap on blank page space. The centre shows or hides the controls; the sides already turned the page. */
export function tapAction(zone: 'left' | 'center' | 'right', overlayOpen: boolean): TapAction {
  if (zone === 'center' && !overlayOpen) return 'toggle-controls';
  return 'close-overlays';
}

export type OrientationLockName = 'DEFAULT' | 'PORTRAIT_UP' | 'LANDSCAPE';

/** Names of expo-screen-orientation's OrientationLock values for each reader setting. */
export function orientationLockName(setting: 'auto' | 'portrait' | 'landscape'): OrientationLockName {
  return { auto: 'DEFAULT', portrait: 'PORTRAIT_UP', landscape: 'LANDSCAPE' }[setting] as OrientationLockName;
}
