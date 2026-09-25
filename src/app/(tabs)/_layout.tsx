import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import AppTabs from '@/components/app-tabs';
import { isOnboardingComplete } from '@/db/config';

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

  // Hold on the splash-covered blank frame until the check resolves, so we
  // never flash Home before redirecting to onboarding.
  if (ready === undefined) return null;
  if (!ready) return <Redirect href="/onboarding" />;

  return <AppTabs />;
}
