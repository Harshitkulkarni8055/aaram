import { AccessibilityInfo } from 'react-native';

type Handle = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0];
let trigger: Handle | null = null;

export function focusOn(target: unknown) {
  if (!target) return;
  try {
    AccessibilityInfo.sendAccessibilityEvent(target as Handle, 'focus');
  } catch {
    // The element has gone. The screen reader keeps its own place.
  }
}

// Remember what opened a sheet, so focus can go back to it.
export const rememberTrigger = (target: unknown) => { trigger = target as Handle; };
export const returnFocus = () => focusOn(trigger);
export const announce = (message: string) => AccessibilityInfo.announceForAccessibility(message);
