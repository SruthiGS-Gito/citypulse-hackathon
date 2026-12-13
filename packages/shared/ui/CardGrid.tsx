import { Children, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { aspect, radius, space } from '../tokens/layout';
import { glassBlur } from './Glass';
import { Txt } from './Txt';

/**
 * Equal cards (DESIGN.md): every card in a row has the same height (the row stretches its
 * children), images use one fixed ratio, titles clamp to 2 lines, footers sit on the bottom edge.
 * `columns` cards per row; on narrow screens pass `scroll` for a horizontal row of fixed width.
 */
export function CardGrid({
  children,
  columns,
  gap = space[4],
  scroll = false,
  itemWidth = 260,
  accessibilityLabel,
}: {
  children: ReactNode;
  columns: number;
  gap?: number;
  scroll?: boolean;
  itemWidth?: number;
  accessibilityLabel?: string;
}) {
  const items = Children.toArray(children);
  if (scroll) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={accessibilityLabel}
        contentContainerStyle={{ gap, alignItems: 'stretch', paddingRight: space[2] }}
      >
        {items.map((c, i) => (
          <View key={i} style={{ width: itemWidth, alignSelf: 'stretch' }}>
            {c}
          </View>
        ))}
      </ScrollView>
    );
  }
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap }} accessibilityLabel={accessibilityLabel}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap, alignItems: 'stretch' }}>
          {Array.from({ length: columns }, (_, i) => (
            <View key={i} style={{ flex: 1, minWidth: 0 }}>
              {row[i] ?? null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * One card of a CardGrid: fills the cell's height. `media` is drawn in a fixed-ratio box
 * (16:9 by default, or 1:1), `title` clamps to 2 lines, `footer` is pinned to the bottom.
 */
export function MediaCard({
  media,
  ratio = 'wide',
  eyebrow,
  title,
  children,
  footer,
  onPress,
  accessibilityLabel,
  style,
}: {
  media?: ReactNode;
  ratio?: keyof typeof aspect;
  eyebrow?: ReactNode;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      {media !== undefined && (
        <View style={{ width: '100%', aspectRatio: aspect[ratio], overflow: 'hidden', backgroundColor: colors.surfaceMuted }}>
          {media}
        </View>
      )}
      <View style={{ flex: 1, padding: space[4], gap: space[2] }}>
        {eyebrow}
        <Txt variant="h4" numberOfLines={2} style={{ minHeight: 44 }}>
          {title}
        </Txt>
        {children}
        <View style={{ flex: 1 }} />
        {footer}
      </View>
    </>
  );
  const box: ViewStyle = {
    flex: 1,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glass,
    overflow: 'hidden',
    ...(glassBlur() as object),
    ...style,
  };
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} style={box}>
      {body}
    </Pressable>
  ) : (
    <View style={box} accessibilityLabel={accessibilityLabel}>
      {body}
    </View>
  );
}
