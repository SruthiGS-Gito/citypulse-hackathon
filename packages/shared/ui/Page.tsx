import { createContext, useContext, type ReactNode } from 'react';
import { Platform, ScrollView, View, type ViewStyle } from 'react-native';
import { useBreakpoint } from '../useBreakpoint';
import { layout, space } from '../tokens/layout';

/** The shell supplies the footer; MFE screens never import the shell (MFE rule), they just use <Page>. */
const FooterContext = createContext<ReactNode>(null);
export const PageFooterProvider = FooterContext.Provider;

/**
 * The ONE scroll area of a screen (DESIGN.md). Content sits in a centred container (max 1200 px,
 * or 720 for `narrow` forms and settings). The shell's footer is placed after the content, at the
 * bottom of the scroll. The sidebar and top bar never scroll.
 */
export function Page({
  children,
  narrow = false,
  gap = space[6],
  label,
  clearance = 0,
}: {
  children: ReactNode;
  narrow?: boolean;
  gap?: number;
  label?: string;
  /** Extra bottom space when a floating action button covers the end of the page. */
  clearance?: number;
}) {
  const footer = useContext(FooterContext);
  const { isLaptop } = useBreakpoint();
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ flexGrow: 1 }}
      accessibilityLabel={label}
      {...({ dataSet: { scroll: 'main' } } as object)}
    >
      <View
        style={{
          width: '100%',
          maxWidth: narrow ? 720 : layout.maxContentWidth,
          alignSelf: 'center',
          paddingHorizontal: isLaptop ? space[6] : space[4],
          paddingTop: isLaptop ? space[6] : space[4],
          paddingBottom: space[8] + clearance,
          gap,
        }}
      >
        {children}
      </View>
      <View style={{ flex: 1 }} />
      {footer}
    </ScrollView>
  );
}

/**
 * Responsive card grid: CSS `repeat(auto-fill, minmax(280px, 1fr))` on web, so cards keep a
 * sensible width and are never stretched across the page. Native falls back to wrapping rows.
 */
export function Grid({ children, min = layout.gridMin, gap = space[4], style }: { children: ReactNode; min?: number; gap?: number; style?: ViewStyle }) {
  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          { display: 'grid' as 'flex', gap, gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))` } as ViewStyle,
          style,
        ]}
      >
        {children}
      </View>
    );
  }
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap }, style]}>{children}</View>;
}

/** A block of running text: never wider than 680 px. */
export function TextBlock({ children, gap = space[3] }: { children: ReactNode; gap?: number }) {
  return <View style={{ maxWidth: layout.textMax, gap }} {...({ dataSet: { selectable: 'true' } } as object)}>{children}</View>;
}
