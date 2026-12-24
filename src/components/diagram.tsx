import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { describeDiagram, layoutDiagram, parseDiagram, type Line, type NodeKind } from '@/lib/diagram';

const SHAPE: Record<NodeKind, object> = {
  service: { borderRadius: 8 },
  client: { borderRadius: 26 },
  store: { borderRadius: 8, borderBottomWidth: 5 },
  queue: { borderRadius: 8, borderLeftWidth: 5, borderRightWidth: 5 },
  external: { borderRadius: 8, borderStyle: 'dashed' as const },
};

/** Draws an architecture diagram with plain views. See src/lib/diagram.ts. */
export function DiagramView({ source }: { source: string }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const diagram = useMemo(() => {
    try {
      return parseDiagram(source);
    } catch {
      return null; // content is checked before release; show nothing rather than crash
    }
  }, [source]);
  if (!diagram) return null;
  const layout = width > 0 ? layoutDiagram(diagram, width) : null;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeDiagram(diagram)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: layout?.height ?? 200 }}>
      {layout?.lines.map((l, i) => (
        <Arrow key={i} line={l} color={theme.textSecondary} />
      ))}
      {layout?.boxes.map((b) => (
        <View
          key={b.name}
          style={[
            styles.box,
            { left: b.x, top: b.y, width: b.width, height: b.height, backgroundColor: theme.backgroundElement, borderColor: b.kind === 'service' ? theme.accent : theme.textSecondary },
            SHAPE[b.kind],
          ]}>
          <ThemedText type="smallBold" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.name}>
            {b.name}
          </ThemedText>
        </View>
      ))}
      {layout?.lines.map((l, i) =>
        l.label ? (
          <View key={`label-${i}`} style={[styles.label, { left: (l.x1 + l.x2) / 2 - 60, top: (l.y1 + l.y2) / 2 - 9 }]}>
            <ThemedText type="small" maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.labelText, { backgroundColor: theme.background }]}>
              {l.label}
            </ThemedText>
          </View>
        ) : null,
      )}
    </View>
  );
}

function Arrow({ line, color }: { line: Line; color: string }) {
  const dx = line.x2 - line.x1;
  const dy = line.y2 - line.y1;
  const length = Math.hypot(dx, dy);
  const angle = `${Math.atan2(dy, dx)}rad`;
  return (
    <>
      <View
        style={{
          position: 'absolute',
          left: (line.x1 + line.x2) / 2 - length / 2,
          top: (line.y1 + line.y2) / 2 - 0.75,
          width: length,
          height: 1.5,
          backgroundColor: color,
          transform: [{ rotate: angle }],
        }}
      />
      {/* A square with two borders, turned 45 degrees, makes the arrowhead. */}
      <View
        style={{
          position: 'absolute',
          left: line.x2 - 4 - (dx / length) * 5,
          top: line.y2 - 4 - (dy / length) * 5,
          width: 8,
          height: 8,
          borderTopWidth: 1.5,
          borderRightWidth: 1.5,
          borderColor: color,
          transform: [{ rotate: angle }, { rotate: '45deg' }],
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  name: { textAlign: 'center', lineHeight: 18 },
  label: { position: 'absolute', width: 120, alignItems: 'center' },
  labelText: { fontSize: 11, lineHeight: 16, paddingHorizontal: 4, borderRadius: 4, overflow: 'hidden' },
});
