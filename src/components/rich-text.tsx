import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CodeBlock } from '@/components/code-block';
import { DiagramView } from '@/components/diagram';
import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseBlocks, parseInline, plainText, type Block } from '@/lib/markdown';

/** One run of text with **bold**, *italic* and `code`. The inner runs are plain
 *  Text, which takes size and color from around it but not padding or width. */
export function InlineText({ text, ...rest }: ThemedTextProps & { text: string }) {
  const theme = useTheme();
  return (
    <ThemedText type="body" {...rest}>
      {parseInline(text).map((run, i) =>
        run.code ? (
          <Text key={i} style={[styles.code, { backgroundColor: theme.backgroundSelected }]}>
            {run.text}
          </Text>
        ) : run.bold || run.italic ? (
          <Text key={i} style={run.bold ? styles.bold : styles.italic}>
            {run.text}
          </Text>
        ) : (
          run.text
        ),
      )}
    </ThemedText>
  );
}

/** Renders a lesson body. */
export function RichText({ source }: { source: string }) {
  const blocks = useMemo(() => parseBlocks(source), [source]);
  return (
    <View style={styles.stack}>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </View>
  );
}

function BlockView({ block }: { block: Block }) {
  const theme = useTheme();
  switch (block.type) {
    case 'heading':
      return (
        <ThemedText type="heading" accessibilityRole="header" style={styles.heading}>
          {block.text}
        </ThemedText>
      );
    case 'paragraph':
      return <InlineText text={block.text} />;
    case 'note':
      return (
        <View style={[styles.note, { backgroundColor: theme.accentSurface }]}>
          <InlineText text={block.text} />
        </View>
      );
    case 'list':
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.item}>
              <ThemedText type="body" themeColor="textSecondary" style={block.ordered ? styles.number : styles.bullet}>
                {block.ordered ? `${i + 1}.` : '•'}
              </ThemedText>
              <InlineText text={item} style={styles.itemText} />
            </View>
          ))}
        </View>
      );
    case 'table':
      return <Table head={block.head} rows={block.rows} />;
    case 'code':
      return <CodeBlock source={block.source} />;
    case 'diagram':
      return <DiagramView source={block.source} />;
  }
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  const theme = useTheme();
  // Columns are sized by their longest cell. A narrow table shares out the rest
  // of the width, and a wide one scrolls sideways.
  const widths = head.map((h, c) => Math.min(220, Math.max(64, 9 * Math.max(1.1 * plainText(h).length, ...rows.map((r) => plainText(r[c] ?? '').length)) + 28)));
  const all = [head, ...rows];
  return (
    <ScrollView horizontal style={[styles.table, { borderColor: theme.border }]} contentContainerStyle={styles.fill}>
      <View style={styles.fill}>
        {all.map((row, r) => (
          <View
            key={r}
            accessible
            accessibilityLabel={r === 0 ? `Columns: ${head.map(plainText).join(', ')}` : row.map((c, i) => `${plainText(head[i])}: ${plainText(c)}`).join('. ')}
            style={[styles.tableRow, r > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }, r === 0 && { backgroundColor: theme.backgroundElement }]}>
            {head.map((_, c) => (
              <InlineText key={c} text={row[c] ?? ''} type={r === 0 ? 'smallBold' : 'small'} style={[styles.cell, { width: widths[c] }]} />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.three },
  heading: { marginTop: Spacing.two },
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
  code: { fontFamily: Fonts.mono, fontSize: 14, fontWeight: 400 },
  note: { borderRadius: Radius, padding: Spacing.three },
  list: { gap: Spacing.two },
  item: { flexDirection: 'row' },
  bullet: { width: 20 },
  number: { minWidth: 28 },
  itemText: { flex: 1 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, flexGrow: 0 },
  fill: { flexGrow: 1 },
  tableRow: { flexDirection: 'row' },
  cell: { flexGrow: 1, flexShrink: 0, paddingHorizontal: 12, paddingVertical: Spacing.two },
});
