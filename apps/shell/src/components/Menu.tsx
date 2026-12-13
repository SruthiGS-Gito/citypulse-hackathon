import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, View, type ViewStyle } from 'react-native';
import { elevation, radius, space, touch, Txt, useTheme } from '@citypulse/shared';

export interface MenuItem {
  label: string;
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
  onPress?: () => void;
  /** Starts a new group with this small heading (e.g. "Demo tools"). */
  section?: string;
}

/**
 * A small dropdown menu: a trigger button and a list of items. Closes on choice, Escape or a
 * click outside. Items are 44 px tall and keyboard-focusable.
 */
export function Menu({
  trigger,
  label,
  items,
  align = 'right',
  header,
}: {
  trigger: (open: boolean) => ReactNode;
  label: string;
  items: MenuItem[];
  align?: 'left' | 'right';
  header?: ReactNode;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const panel: ViewStyle = {
    position: 'absolute',
    top: '100%',
    marginTop: space[2],
    [align]: 0,
    minWidth: 240,
    zIndex: 50,
    padding: space[2],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...elevation[2],
  };

  return (
    <View style={{ position: 'relative', zIndex: open ? 50 : 1 }}>
      {/* trigger */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        aria-haspopup="menu"
        onPress={() => setOpen((v) => !v)}
      >
        {trigger(open)}
      </Pressable>
      {open && (
        <>
          <Pressable
            accessibilityLabel="Close menu"
            onPress={() => setOpen(false)}
            style={{ position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as 'absolute', top: -2000, left: -2000, right: -2000, bottom: -2000, zIndex: 40 }}
          />
          <View role="menu" style={panel} {...({ dataSet: { popover: 'true' } } as object)}>
            {header}
            {items.map((it) => [
              it.section ? (
                <View key={`s-${it.section}`} style={{ marginTop: space[2], paddingTop: space[2], paddingHorizontal: space[3], paddingBottom: space[1], borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Txt variant="eyebrow" color={colors.demo}>
                    {it.section}
                  </Txt>
                </View>
              ) : null,
              <Pressable
                key={it.label}
                role="menuitem"
                accessibilityLabel={it.hint ? `${it.label}. ${it.hint}` : it.label}
                accessibilityState={{ disabled: !!it.disabled }}
                disabled={it.disabled}
                onPress={() => {
                  setOpen(false);
                  it.onPress?.();
                }}
                style={(s) => ({
                  minHeight: touch.min,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[3],
                  paddingHorizontal: space[3],
                  borderRadius: radius.lg,
                  backgroundColor: (s as { hovered?: boolean }).hovered && !it.disabled ? colors.surfaceMuted : 'transparent',
                })}
              >
                {it.icon}
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong" tone={it.disabled ? 'subtle' : 'default'}>
                    {it.label}
                  </Txt>
                  {it.hint && (
                    <Txt variant="small" tone="subtle">
                      {it.hint}
                    </Txt>
                  )}
                </View>
              </Pressable>,
            ])}
          </View>
        </>
      )}
    </View>
  );
}
