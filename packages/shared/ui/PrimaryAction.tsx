import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useBreakpoint } from '../useBreakpoint';
import { space } from '../tokens/layout';
import { Button } from './Button';
import { glassBlur } from './Glass';
import { Txt } from './Txt';
import { useTheme } from '../theme';

/** Space a scrolling screen leaves at the bottom so the floating phone bar never covers content. */
export const PRIMARY_ACTION_CLEARANCE = 112;

/** Bottom padding for a screen with a PrimaryAction: room for the floating bar on phone only. */
export function usePrimaryActionClearance(): number {
  return useBreakpoint().isLaptop ? space[6] : PRIMARY_ACTION_CLEARANCE;
}

/**
 * The one primary action of a screen, always in the same place.
 * Phone: a floating full-width bar at the bottom (thumb reach, just above the tab bar).
 * Laptop: an inline action row under the content, right-aligned. It takes its own space,
 * so it never covers anything.
 * Render it as a sibling AFTER the screen's ScrollView, inside a flex: 1 container.
 */
export function PrimaryAction({ label, icon, onPress, hint }: { label: string; icon?: ReactNode; onPress: () => void; hint?: string }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  if (isLaptop) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: space[3],
          paddingTop: space[3],
          marginTop: space[1],
          borderTopWidth: 1,
          borderTopColor: colors.glassBorder,
        }}
      >
        {hint ? (
          <Txt variant="small" tone="muted">
            {hint}
          </Txt>
        ) : null}
        <Button kind="cta" label={label} icon={icon} onPress={onPress} />
      </View>
    );
  }
  return (
    <View
      pointerEvents="box-none"
      style={[
        { position: 'absolute', bottom: space[3], right: space[4], left: space[4] },
      ]}
    >
      <View
        style={[
          { padding: space[2], gap: space[1], borderRadius: 18, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassBorder },
          glassBlur(12),
        ]}
      >
        <Button kind="cta" label={label} icon={icon} onPress={onPress} />
        {hint ? (
          <Txt variant="caption" tone="muted" style={{ textAlign: 'center' }}>
            {hint}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}
