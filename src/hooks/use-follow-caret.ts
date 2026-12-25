import { createContext, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Keyboard, Platform, type KeyboardEvent, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ViewInstance } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { scrollTarget, type Span } from '@/lib/followCaret';

/** A text field on the page, and where its caret line is, from the field's top. */
export type FollowedField = { view: RefObject<ViewInstance | null>; caret: () => Span };
export type FollowPage = {
  /** Announce a field that wants to be followed. Returns how to take it back. */
  join: () => () => void;
  /** The user went to this field or typed in it: keep its line in view. */
  follow: (field: FollowedField) => void;
  /** Something moved in this field. Ignored after the user scrolled away. */
  moved: (field: FollowedField) => void;
  /** The user left this field, so the page stays where it is. */
  leave: (field: FollowedField) => void;
};

/** Set inside the scrolling part of a page. A footer stands above the keyboard already. */
export const FollowPageContext = createContext<FollowPage | null>(null);

/**
 * Keeps the line being typed above the keyboard while its field grows. iOS does
 * this only at the moment the keyboard changes size, and then for the whole
 * field, not for the line. So a page with such a field also takes over the space
 * for the keyboard. Other pages leave that to iOS.
 */
export function useFollowCaret(hasFooter: boolean) {
  const reduced = useReducedMotion();
  const [fields, setFields] = useState(0);
  const [covered, setCovered] = useState(0);
  const own = Platform.OS === 'ios' && fields > 0;

  const scroll = useRef<ScrollViewInstance | null>(null);
  const content = useRef<ViewInstance | null>(null);
  const size = useRef({ offset: 0, viewHeight: 0, contentHeight: 0 });
  const active = useRef<FollowedField | null>(null);
  const following = useRef(false);
  const frame = useRef<number | null>(null);

  const latest = useRef({ covered, reduced });
  const place = useCallback(() => {
    // Several things move at once when a line is added. Look once, after them.
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const field = active.current;
      if (!following.current || !field || !content.current) return;
      field.view.current?.measureLayout(content.current, (_x, y) => {
        const line = field.caret();
        const to = scrollTarget({ ...size.current, caret: { top: y + line.top, bottom: y + line.bottom }, covered: latest.current.covered, margin: Spacing.three });
        if (to !== null) scroll.current?.scrollTo({ y: to, animated: !latest.current.reduced });
      });
    });
  }, []);
  useEffect(() => {
    latest.current = { covered, reduced };
    place();
  }, [covered, reduced, place]);
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  useEffect(() => {
    if (!own) return;
    const measure = (screenY: number, height: number) => {
      // With a footer the whole page shrinks instead, so nothing is covered.
      if (hasFooter || height === 0) return setCovered(0);
      scroll.current?.measureInWindow((_x, y, _w, h) => setCovered(Math.max(0, y + h - screenY)));
    };
    const changed = ({ endCoordinates: k }: KeyboardEvent) => measure(k.screenY, k.height);
    const open = Keyboard.metrics();
    if (open) measure(open.screenY, open.height);
    const subs = [
      Keyboard.addListener('keyboardWillChangeFrame', changed),
      Keyboard.addListener('keyboardDidShow', place),
      // Also sent when the keyboard is undocked on an iPad.
      Keyboard.addListener('keyboardWillHide', () => setCovered(0)),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      setCovered(0);
    };
  }, [own, hasFooter, place]);

  const page = useMemo<FollowPage>(
    () => ({
      join: () => {
        setFields((n) => n + 1);
        return () => setFields((n) => n - 1);
      },
      follow: (field) => {
        active.current = field;
        following.current = true;
        place();
      },
      moved: (field) => {
        if (active.current === field) place();
      },
      leave: (field) => {
        if (active.current === field) active.current = null;
      },
    }),
    [place],
  );

  const scrollProps = {
    ref: scroll,
    innerViewRef: content,
    automaticallyAdjustKeyboardInsets: !hasFooter && !own,
    ...(own ? { contentInset: { bottom: covered }, scrollIndicatorInsets: { bottom: covered } } : {}),
    scrollEventThrottle: 16,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      size.current.offset = e.nativeEvent.contentOffset.y;
    },
    // Scrolling by hand wins, until the next key.
    onScrollBeginDrag: () => {
      following.current = false;
    },
    onLayout: (e: LayoutChangeEvent) => {
      size.current.viewHeight = e.nativeEvent.layout.height;
      place();
    },
    onContentSizeChange: (_w: number, h: number) => {
      size.current.contentHeight = h;
      place();
    },
  };
  return { page, scrollProps };
}
