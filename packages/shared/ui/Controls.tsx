import { Info } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { elevation, radius, space, touch } from '../tokens/layout';
import { Txt } from './Txt';

export interface Segment<T extends string> {
  value: T;
  label: string;
  a11y?: string;
  disabled?: boolean;
}

/**
 * Segmented control (DESIGN.md): ONE container, equal-width segments, same height, text centred.
 * Used for times, place pickers and filters. `scroll` lets many segments scroll sideways while each
 * keeps the same width (`segmentWidth`).
 */
export function Segmented<T extends string>({
  segments,
  value,
  onChange,
  label,
  scroll = false,
  segmentWidth = 120,
}: {
  segments: Segment<T>[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
  scroll?: boolean;
  segmentWidth?: number;
}) {
  const { colors } = useTheme();
  const row = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        padding: 4,
        gap: 4,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        alignSelf: scroll ? 'flex-start' : 'stretch',
      }}
    >
      {segments.map((s) => {
        const on = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: !!s.disabled }}
            accessibilityLabel={s.a11y ?? s.label}
            disabled={s.disabled}
            onPress={() => onChange(s.value)}
            style={(st) => ({
              ...(scroll ? { width: segmentWidth } : { flex: 1, flexBasis: 0 }),
              minHeight: touch.min - 4,
              paddingHorizontal: space[2],
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.md,
              backgroundColor: on ? colors.primary : (st as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
              opacity: s.disabled ? 0.5 : 1,
            })}
          >
            <Txt variant="bodyStrong" numberOfLines={1} color={on ? colors.onPrimary : colors.text} style={{ textAlign: 'center' }}>
              {s.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
  if (!scroll) return row;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
      {row}
    </ScrollView>
  );
}

/** Hover / focus tooltip for icon-only controls (web). Screen readers use the aria-label instead. */
export function Tooltip({ text, children, side = 'bottom', show = true }: { text: string; children: ReactNode; side?: 'bottom' | 'right' | 'top'; show?: boolean }) {
  const { colors } = useTheme();
  const [on, setOn] = useState(false);
  const pos: ViewStyle =
    side === 'right'
      ? { left: '100%', top: '50%', marginLeft: space[2], transform: [{ translateY: -14 }] }
      : side === 'top'
        ? { bottom: '100%', alignSelf: 'center', marginBottom: space[2] }
        : { top: '100%', alignSelf: 'center', marginTop: space[2] };
  const hover = Platform.OS === 'web' ? ({ onMouseEnter: () => setOn(true), onMouseLeave: () => setOn(false), onFocus: () => setOn(true), onBlur: () => setOn(false) } as object) : {};
  return (
    <View style={{ position: 'relative', alignItems: 'center', zIndex: on ? 60 : undefined }} {...hover}>
      {children}
      {show && on && (
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', zIndex: 60, ...pos, paddingHorizontal: space[2], paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.text }}>
          <Txt variant="small" numberOfLines={1} color={colors.background} style={{ ...({ whiteSpace: 'nowrap' } as object) }}>
            {text}
          </Txt>
        </View>
      )}
    </View>
  );
}

/** A 44 px icon-only button with an aria-label and a tooltip. */
export function IconButton({
  label,
  onPress,
  children,
  tooltipSide = 'bottom',
  expanded,
  pressed,
  bordered = false,
  size = touch.min,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  tooltipSide?: 'bottom' | 'right' | 'top';
  expanded?: boolean;
  pressed?: boolean;
  bordered?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <Tooltip text={label} side={tooltipSide}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        aria-pressed={pressed}
        onPress={onPress}
        style={(s) => ({
          width: size,
          height: size,
          borderRadius: radius.control,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: bordered ? 1 : 0,
          borderColor: colors.border,
          backgroundColor: (s as { hovered?: boolean }).hovered || pressed ? colors.surfaceMuted : 'transparent',
        })}
      >
        {children}
      </Pressable>
    </Tooltip>
  );
}

/**
 * Small popover anchored to a trigger. Closes on Escape, a click outside, or the trigger again.
 * Used for the (i) details: source, confidence, last updated, "Demo data" explanation.
 */
export function Popover({
  label,
  trigger,
  children,
  align = 'right',
  width = 300,
}: {
  label: string;
  trigger: (open: boolean) => ReactNode;
  children: ReactNode;
  align?: 'left' | 'right';
  width?: number;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <View style={{ position: 'relative', zIndex: open ? 70 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)}>
        {trigger(open)}
      </Pressable>
      {open && (
        <>
          <Pressable
            accessibilityLabel="Close"
            onPress={() => setOpen(false)}
            style={{ position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as 'absolute', top: -2000, left: -2000, right: -2000, bottom: -2000, zIndex: 69 }}
          />
          <View
            role="dialog"
            aria-label={label}
            {...({ dataSet: { popover: 'true', selectable: 'true' } } as object)}
            style={{
              position: 'absolute',
              top: '100%',
              [align]: 0,
              marginTop: space[2],
              width,
              maxWidth: 360,
              zIndex: 70,
              padding: space[4],
              gap: space[2],
              borderRadius: radius.card,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              ...elevation[2],
            }}
          >
            {children}
          </View>
        </>
      )}
    </View>
  );
}

/** The (i) button: hides analyst detail (source, confidence, method) behind one tap. */
export function InfoButton({ label, children, align = 'right' }: { label: string; children: ReactNode; align?: 'left' | 'right' }) {
  const { colors } = useTheme();
  return (
    <Popover
      label={label}
      align={align}
      trigger={(open) => (
        <Tooltip text={label} show={!open}>
          <View style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full }}>
            <Info size={18} color={colors.textMuted} aria-hidden />
          </View>
        </Tooltip>
      )}
    >
      {children}
    </Popover>
  );
}
