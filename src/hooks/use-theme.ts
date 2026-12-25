/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  // "No preference" has a different name in each SDK. Everything but dark is light.
  return Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
