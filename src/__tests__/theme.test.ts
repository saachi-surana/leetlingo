import { Colors, type ThemeColor } from '@/constants/theme';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const pairs: [ThemeColor, ThemeColor][] = [
  ...(['text', 'textSecondary', 'accentText'] as const).flatMap((t) => (['background', 'backgroundElement'] as const).map((b): [ThemeColor, ThemeColor] => [t, b])),
  ['text', 'backgroundSelected'],
  ['onAccent', 'accent'],
  ['success', 'successSurface'],
  ['danger', 'dangerSurface'],
  ['text', 'successSurface'],
  ['text', 'dangerSurface'],
];

describe.each(['light', 'dark'] as const)('%s', (scheme) => {
  it.each(pairs)('%s on %s is readable (4.5:1)', (fg, bg) => {
    expect(contrast(Colors[scheme][fg], Colors[scheme][bg])).toBeGreaterThanOrEqual(4.5);
  });
});
