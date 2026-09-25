import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet } from 'react-native';

import { OnboardingScreen } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { setConfig } from '@/db/config';

// Expo Go (appOwnership === 'expo') dropped remote-push support in SDK 53+;
// calling getExpoPushTokenAsync there crashes the native runtime, so we never
// attempt a token in Expo Go — only a local permission request.
const IS_EXPO_GO = Constants.appOwnership === 'expo';

type PushResult = { granted: boolean; token: string | null };

/**
 * Request notification permission and, outside Expo Go, resolve an Expo push
 * token. Never throws — every native call is guarded so a failure here can't
 * take down onboarding. A missing token is not a hard failure; permission may
 * still be granted (e.g. in Expo Go).
 */
async function registerForPush(): Promise<PushResult> {
  try {
    // Android needs a channel before the permission prompt appears / a token
    // can be issued (SDK 57 notifications guide).
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Daily reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return { granted: false, token: null };

    // In Expo Go, stop at local permission — no remote push token.
    if (IS_EXPO_GO) return { granted: true, token: null };

    try {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
      const token = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );
      return { granted: true, token: token.data };
    } catch {
      // Token fetch contacts Expo's servers and can fail offline — permission
      // was still granted, so don't treat this as a hard failure.
      return { granted: true, token: null };
    }
  } catch {
    // Any native/permission failure: complete onboarding without push.
    return { granted: false, token: null };
  }
}

export default function NotificationsStep() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function finish(enablePush: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      let pushToken: string | null = null;
      if (enablePush) {
        const result = await registerForPush();
        pushToken = result.token;
        // Only warn on an outright permission denial. Granted-without-token
        // (the normal Expo Go case) is fine — local reminders still work.
        if (!result.granted) {
          Alert.alert(
            'Notifications off',
            'Reminders are disabled. You can enable them later in Settings.',
          );
        }
      }
      await setConfig({
        ...(pushToken ? { push_token: pushToken } : {}),
        onboarding_complete: true,
      });
      router.replace('/');
    } catch (e) {
      Alert.alert('Could not finish', String(e));
      setBusy(false);
    }
  }

  return (
    <OnboardingScreen
      stepText="Step 5 of 5"
      title="Stay on streak"
      subtitle="A daily nudge is the difference between a 3-day streak and a 300-day one. Turn on reminders to get pushed when you haven't solved yet."
      primaryLabel={busy ? 'Setting up…' : 'Enable reminders'}
      onPrimary={() => finish(true)}
      primaryDisabled={busy}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">Why reminders?</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          We only nudge when you still have problems left for the day. No spam,
          just a streak-saver.
        </ThemedText>
      </ThemedView>

      <Pressable
        onPress={() => finish(false)}
        disabled={busy}
        accessibilityRole="button"
        style={({ pressed }) => [styles.skip, { opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          Not now
        </ThemedText>
      </Pressable>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  skip: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
  },
});
