import { Stack } from 'expo-router';

/**
 * Linear onboarding wizard. Each screen pushes the next via router.push;
 * headers are hidden so every step owns its full layout.
 */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />;
}
