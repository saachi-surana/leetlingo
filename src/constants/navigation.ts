/** Options of every page that opens on top of the tabs. */
export const pushed = {
  headerShown: true,
  headerBackButtonDisplayMode: 'minimal',
  headerShadowVisible: false,
  // From SDK 58 on, iOS 26 has a see-through header with the page under it.
  // Our pages start below the header.
  headerTransparent: false,
  // iOS 26 also goes back on a swipe from anywhere. That would fight with the
  // sliders and with code that scrolls sideways, so only the left edge does.
  fullScreenGestureEnabled: false,
} as const;
