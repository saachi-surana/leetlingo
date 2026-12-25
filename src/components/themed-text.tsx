import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'body' | 'heading' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        type === 'default' && styles.default,
        type === 'body' && styles.body,
        type === 'heading' && styles.heading,
        type === 'title' && styles.title,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'subtitle' && styles.subtitle,
        type === 'code' && styles.code,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 400,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 600,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
  },
  body: {
    fontSize: 16,
    lineHeight: 25,
    fontWeight: 400,
  },
  // Headings and numbers are rounded, everything you read is not.
  heading: {
    fontFamily: Fonts.rounded,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: 700,
  },
  title: {
    fontFamily: Fonts.rounded,
    fontSize: 48,
    fontWeight: 800,
    lineHeight: 54,
  },
  subtitle: {
    fontFamily: Fonts.rounded,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: 800,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 13,
    lineHeight: 20,
  },
});
