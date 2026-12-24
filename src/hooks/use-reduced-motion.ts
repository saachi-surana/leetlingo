import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

// Kept outside React, so that no component waits for the answer.
let reduced = false;
const listeners = new Set<() => void>();
const set = (value: boolean) => {
  reduced = value;
  listeners.forEach((l) => l());
};
AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', set);

/** Whether the phone asks for less movement. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => reduced,
    () => reduced,
  );
}
