import { useEffect, useRef } from 'react';

/** Two taps closer than this are one tap with a shaky finger. */
const REPEAT_MS = 500;

/**
 * Drops the second half of a double tap, which would otherwise save twice or
 * open a screen twice. A press counts as new once `look` (what the control
 * shows) has changed, so quick use of a control that responded still works.
 */
export function useSinglePress(onPress: (() => void) | undefined, look: string, repeat = false): (() => void) | undefined {
  const last = useRef(-Infinity);
  useEffect(() => {
    last.current = -Infinity;
  }, [look]);
  if (!onPress || repeat) return onPress;
  return () => {
    const since = Date.now() - last.current;
    // A negative gap means the clock was changed.
    if (since >= 0 && since < REPEAT_MS) return;
    last.current = Date.now();
    onPress();
  };
}
