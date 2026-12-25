import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { subscribeActivity } from '@/db/activity';
import { localDateString, subscribeAttempts } from '@/db/attempts';
import { subscribeConfig } from '@/db/config';
import { subscribeLessons } from '@/db/lessons';
import { subscribeSessions } from '@/db/sessions';

const SOURCES = [subscribeAttempts, subscribeActivity, subscribeConfig, subscribeLessons, subscribeSessions];

/**
 * Load data for a screen and keep it current: on focus, and whenever attempts,
 * activity, lessons, sessions or settings change. `load` must be stable (a module-level
 * function or useCallback). Data stays on screen while it reloads. Coming back
 * to the app on a new day reloads too, since focus does not change then.
 */
export function useLive<T>(load: () => Promise<T>): { data: T | null; failed: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const loadedOn = useRef('');

  const reload = useCallback(() => {
    const request = ++latest.current;
    loadedOn.current = localDateString();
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
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active' && loadedOn.current !== localDateString()) reload();
    });
    return () => {
      // The counter, not a node: the newest value is the one to retire.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      latest.current++;
      stops.forEach((stop) => stop());
      app.remove();
    };
  }, [reload]);

  return { data, failed, reload };
}
