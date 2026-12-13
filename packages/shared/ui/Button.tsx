import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View, type PressableProps, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { radius, space, touch } from '../tokens/layout';
import { Txt } from './Txt';

type Kind = 'primary' | 'cta' | 'neutral' | 'inverse';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  kind?: Kind;
  icon?: ReactNode;
  loading?: boolean;
  style?: ViewStyle;
}

export function Button({ label, kind = 'primary', icon, loading, disabled, style, ...rest }: ButtonProps) {
  const { colors } = useTheme();
  const palette: Record<Kind, { bg: string; fg: string; border: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    // one accent for primary buttons (DESIGN.md): 'cta' is kept as a name but looks like primary
    cta: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    neutral: { bg: colors.surfaceMuted, fg: colors.text, border: colors.borderStrong },
    inverse: { bg: colors.text, fg: colors.background, border: colors.text },
  };
  const p = palette[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          minHeight: touch.comfortable,
          paddingHorizontal: space[5],
          paddingVertical: space[3],
          borderRadius: radius.control,
          backgroundColor: p.bg,
          borderWidth: 1,
          borderColor: p.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[2],
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={p.fg} /> : icon ? <View>{icon}</View> : null}
      <Txt variant="bodyStrong" color={p.fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Toggle chip (aria-pressed equivalent via accessibilityState.selected). */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: touch.min,
        paddingHorizontal: space[3.5],
        justifyContent: 'center',
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: selected ? colors.accent : colors.borderStrong,
        backgroundColor: selected ? colors.accent : colors.glassStrong,
      }}
    >
      <Txt variant="small" color={selected ? colors.onAccent : colors.text} style={{ fontWeight: '600' }}>
        {label}
      </Txt>
    </Pressable>
  );
}
