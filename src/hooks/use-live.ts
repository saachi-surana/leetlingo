import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { subscribeActivity } from '@/db/activity';
import { subscribeAttempts } from '@/db/attempts';
import { subscribeConfig } from '@/db/config';
import { subscribeLessons } from '@/db/lessons';
import { subscribeSessions } from '@/db/sessions';

const SOURCES = [subscribeAttempts, subscribeActivity, subscribeConfig, subscribeLessons, subscribeSessions];

/**
 * Load data for a screen and keep it current: on focus, and whenever attempts,
 * activity, lessons, sessions or settings change. `load` must be stable (a module-level
 * function or useCallback). Data stays on screen while it reloads.
 */
export function useLive<T>(load: () => Promise<T>): { data: T | null; failed: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(() => {
    const request = ++latest.current;
    load().then(
      (value) => {
        // Only the newest request may update the screen.
        if (request !== latest.current) return;
        setData(value);
        setFailed(false);
      },
      () => {
        if (request === latest.current) setFailed(true);
      },
    );
  }, [load]);

  useFocusEffect(reload);
  useEffect(() => {
    const stops = SOURCES.map((subscribe) => subscribe(reload));
    return () => {
      latest.current++;
      stops.forEach((stop) => stop());
    };
  }, [reload]);

  return { data, failed, reload };
}
