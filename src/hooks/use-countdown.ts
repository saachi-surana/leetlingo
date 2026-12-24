import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getDeviceState, setDeviceState } from '@/db/sessions';
import { cancelTimerAlert, scheduleTimerAlert } from '@/notifications/schedule';

export type Countdown = {
  /** Null until loaded. */
  running: boolean | null;
  /** Seconds left; negative once time is up. */
  left: number;
  start: (minutes: number) => void;
  stop: () => void;
};

/**
 * A countdown kept as an end time in the database, so it stays right while the
 * app is in the background, and after it is closed and reopened.
 */
export function useCountdown(key: string, title: string): Countdown {
  const [endsAt, setEndsAt] = useState<number | null | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    getDeviceState<number>(key)
      .catch(() => null)
      .then((v) => active && setEndsAt(v));
    return () => {
      active = false;
    };
  }, [key]);

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, 1000);
    const sub = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [endsAt]);

  const start = useCallback(
    (minutes: number) => {
      const end = Date.now() + minutes * 60_000;
      setNow(Date.now());
      setEndsAt(end);
      setDeviceState(key, end).catch(() => {});
      scheduleTimerAlert(key, title, new Date(end)).catch(() => {});
    },
    [key, title],
  );
  const stop = useCallback(() => {
    setEndsAt(null);
    setDeviceState(key, null).catch(() => {});
    cancelTimerAlert(key).catch(() => {});
  }, [key]);

  return { running: endsAt === undefined ? null : endsAt !== null, left: endsAt ? Math.round((endsAt - now) / 1000) : 0, start, stop };
}

/** 5400 as "1:30:00", 75 as "1:15", -75 as "-1:15". */
export function formatClock(totalSeconds: number): string {
  const s = Math.abs(totalSeconds);
  const parts = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const text = parts[0] > 0 ? `${parts[0]}:${String(parts[1]).padStart(2, '0')}:${String(parts[2]).padStart(2, '0')}` : `${parts[1]}:${String(parts[2]).padStart(2, '0')}`;
  return totalSeconds < 0 ? `-${text}` : text;
}
