import { useContext, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewInstance } from 'react-native';

import { FollowPageContext, type FollowedField } from '@/hooks/use-follow-caret';
import { caretSpan, LINE_MARK, movedEnd, type TextLine } from '@/lib/followCaret';

/**
 * A text field whose page follows the line being typed. Use it for every
 * multiline field, and for single lines on the same page. Style it with numbers
 * for padding and border. In a footer it is a plain field: give it a maxHeight.
 */
export function GrowingInput(props: TextInputProps & { value: string }) {
  const page = useContext(FollowPageContext);
  return page && Platform.OS === 'ios' ? <Followed {...props} page={page} /> : <TextInput {...props} />;
}

function Followed({ page, style, onChangeText, onFocus, onBlur, onSelectionChange, ...rest }: TextInputProps & { value: string; page: NonNullable<React.ContextType<typeof FollowPageContext>> }) {
  const { value, multiline } = rest;
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  const border = Number(flat.borderWidth ?? 0);
  const paddingTop = Number(flat.paddingTop ?? flat.paddingVertical ?? flat.padding ?? 0);
  const paddingSide = Number(flat.paddingHorizontal ?? flat.padding ?? 0);

  const view = useRef<ViewInstance | null>(null);
  const lines = useRef<TextLine[]>([]);
  const height = useRef(0);
  const selection = useRef<{ start: number; end: number } | null>(null);
  /** Null until the user places the caret; iOS starts at the end. */
  const caret = useRef<number | null>(null);
  const inset = useRef(0);
  useEffect(() => {
    inset.current = border + paddingTop;
  }, [border, paddingTop]);
  const [field] = useState<FollowedField>(() => ({
    view,
    caret: () => {
      if (!lines.current.length) return { top: 0, bottom: height.current };
      const line = caretSpan(lines.current, caret.current ?? Infinity);
      return { top: line.top + inset.current, bottom: line.bottom + inset.current };
    },
  }));
  useEffect(() => page.join(), [page]);

  return (
    <View
      ref={view}
      onLayout={(e) => {
        height.current = e.nativeEvent.layout.height;
        page.moved(field);
      }}>
      <TextInput
        {...rest}
        style={style}
        onFocus={(e) => {
          page.follow(field);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          page.leave(field);
          onBlur?.(e);
        }}
        onChangeText={(text) => {
          page.follow(field);
          onChangeText?.(text);
        }}
        onSelectionChange={(e) => {
          const now = e.nativeEvent.selection;
          caret.current = movedEnd(selection.current ?? now, now);
          selection.current = now;
          page.moved(field);
          onSelectionChange?.(e);
        }}
      />
      {multiline ? (
        // iOS does not say where the caret is. The same text in the same width
        // breaks into the same lines, and those can be asked for.
        <View style={[styles.copy, { borderWidth: border, paddingTop, paddingHorizontal: paddingSide }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text
            style={{ fontSize: flat.fontSize, lineHeight: flat.lineHeight, fontFamily: flat.fontFamily, fontWeight: flat.fontWeight }}
            onTextLayout={(e) => {
              lines.current = e.nativeEvent.lines;
              page.moved(field);
            }}>
            {value + LINE_MARK}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0, borderColor: 'transparent' },
});
