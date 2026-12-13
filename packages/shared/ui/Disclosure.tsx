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
  open: controlled,
  onToggle,
  children,
}: {
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  /** controlled mode (e.g. the player's subtitles toggle) */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const [inner, setInner] = useState(defaultOpen);
  const open = controlled ?? inner;
  const setOpen = (f: (o: boolean) => boolean) => {
    const next = f(open);
    if (controlled === undefined) setInner(next);
    onToggle?.(next);
  };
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
          borderRadius: radius.control,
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
