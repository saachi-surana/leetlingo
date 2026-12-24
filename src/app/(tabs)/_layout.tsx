import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { isOnboardingComplete } from '@/db/config';
import { syncFromWorker } from '@/lib/sync';
import { watchStreak } from '@/lib/streakReport';

export default function TabsLayout() {
  // undefined = still checking; false = needs onboarding; true = show tabs.
  const [ready, setReady] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let mounted = true;
    isOnboardingComplete()
      .then((done) => {
        if (mounted) setReady(done);
      })
      .catch(() => {
        // On a DB read failure, fall back to onboarding rather than a
        // half-configured home screen.
        if (mounted) setReady(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Pull any Worker-queued auto attempts once the tabs are shown. syncFromWorker
  // is debounced (5 min) and a no-op when no Worker URL is configured, so this
  // is safe to fire on every mount.
  useEffect(() => {
    if (ready !== true) return;
    syncFromWorker().catch(() => {});
    // Keeps both reminders quiet once today is counted.
    const stop = watchStreak();
    // Coming back from solving a problem in the browser.
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncFromWorker().catch(() => {});
    });
    return () => {
      stop();
      app.remove();
    };
  }, [ready]);

  // Hold on the splash-covered blank frame until the check resolves, so we
  // never flash Home before redirecting to onboarding.
  if (ready === undefined) return null;
  if (!ready) return <Redirect href="/onboarding" />;

  return <AppTabs />;
}
