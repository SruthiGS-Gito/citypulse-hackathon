import { createContext, useContext, type ReactNode } from 'react';
import { Platform, ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useBreakpoint } from '../useBreakpoint';
import { layout, space } from '../tokens/layout';
import { Txt } from './Txt';

/** The shell supplies the footer; MFE screens never import the shell (MFE rule), they just use <Page>. */
const FooterContext = createContext<ReactNode>(null);
export const PageFooterProvider = FooterContext.Provider;

/**
 * The ONE scroll area of a screen (DESIGN.md). Content sits in a centred container (max 1440 px,
 * or 1100 for `narrow` forms, settings and reading pages). The shell's footer is placed after the content, at the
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
  const { isLaptop, width } = useBreakpoint();
  const { height } = useWindowDimensions();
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
          maxWidth: narrow ? layout.formMax : layout.maxContentWidth,
          // short pages still push the footer below the fold; content paints above the footer, so
          // dropdowns that open near the end overlay it instead of being cut off
          minHeight: Math.max(0, height - layout.barHeight),
          marginBottom: layout.footerGap,
          zIndex: 1,
          alignSelf: 'center',
          paddingHorizontal: width >= 1200 ? layout.pagePadXL : isLaptop ? space[6] : space[4],
          paddingTop: isLaptop ? space[6] : space[4],
          paddingBottom: space[8] + clearance,
          gap,
        }}
      >
        {children}
      </View>
      {footer}
    </ScrollView>
  );
}

/**
 * Responsive card grid: CSS `repeat(auto-fill, minmax(280px, 1fr))` on web, so cards keep a
 * sensible width and are never stretched across the page. Native falls back to wrapping rows.
 */
export function Grid({ children, min = layout.gridMin, gap = space[6], style }: { children: ReactNode; min?: number; gap?: number; style?: ViewStyle }) {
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

/**
 * THE page header: title, an optional one-line subtitle (and small eyebrow above the title), and an
 * optional action on the right. Every screen starts with one.
 */
export function PageHeader({ title, subtitle, eyebrow, action }: { title: string; subtitle?: string; eyebrow?: string; action?: ReactNode }) {
  return (
    // zIndex: the header's action may open a popover; keep it above the content that follows
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: space[4], zIndex: 20 }}>
      <View style={{ flex: 1, minWidth: 220, gap: space[1] }}>
        {eyebrow ? (
          <Txt variant="eyebrow" tone="muted">
            {eyebrow}
          </Txt>
        ) : null}
        <Txt variant="display" accessibilityRole="header" aria-level={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt tone="muted" numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {action ? <View style={{ flexShrink: 0 }}>{action}</View> : null}
    </View>
  );
}

/** THE section title inside a page, with an optional action on the right. */
export function SectionTitle({ children, action, nativeID }: { children: string; action?: ReactNode; nativeID?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3], minHeight: 32 }}>
      <Txt variant="h2" accessibilityRole="header" aria-level={2} nativeID={nativeID} style={{ flexShrink: 1 }}>
        {children}
      </Txt>
      {action}
    </View>
  );
}
