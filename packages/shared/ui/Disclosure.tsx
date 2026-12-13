import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { radius, space, touch } from '../tokens';
import { useTheme } from '../theme';
import { Txt } from './Txt';

/**
 * A folded section: a 44 px header button that shows or hides its children.
 * Closed by default, so the plain-language part of a screen comes first.
 */
export function Disclosure({
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <View style={{ gap: space[4] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? 'Hides these details' : 'Shows these details'}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => ({
          minHeight: touch.min,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          paddingHorizontal: space[3],
          paddingVertical: space[2],
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: focused ? colors.accent : colors.borderStrong,
          backgroundColor: pressed ? colors.accentSoft : colors.surfaceMuted,
        })}
      >
        <Icon size={20} color={colors.accent} aria-hidden />
        <View style={{ flexShrink: 1 }}>
          <Txt variant="bodyStrong">{title}</Txt>
          {hint ? (
            <Txt variant="small" tone="subtle">
              {hint}
            </Txt>
          ) : null}
        </View>
      </Pressable>
      {open ? children : null}
    </View>
  );
}
