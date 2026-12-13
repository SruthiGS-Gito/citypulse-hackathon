import { Sparkles } from 'lucide-react-native';
import { View } from 'react-native';
import { useSimulatedSourcesActive } from '../sources';
import { useTheme } from '../theme';
import { radius, space } from '../tokens/layout';
import { Txt } from './Txt';

/**
 * Honesty label, derived from the data's source (D34): shown while an enabled crowd source is
 * simulated (GET /api/v1/sources), or when `simulated` says this value came from one.
 * `freshness` says where the number came from.
 */
export function SimulatedChip({
  freshness = 'From simulated gate scans',
  simulated,
  inline = false,
}: {
  freshness?: string;
  /** per-value override, e.g. isSimulatedCrowd(place.crowd) */
  simulated?: boolean;
  /** Show it in place. Visitor screens leave this off: the top bar's "Demo data" chip covers
   * them (DESIGN.md, no repeated per-card labels). System Intelligence and proof cards pass it. */
  inline?: boolean;
}) {
  const { colors } = useTheme();
  const active = useSimulatedSourcesActive();
  if (!inline || !(simulated ?? active)) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
      <View
        accessible
        accessibilityLabel="Simulated data"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[1],
          paddingHorizontal: space[2],
          paddingVertical: 2,
          borderRadius: radius.sm,
          backgroundColor: colors.simulatedChipBg,
          borderWidth: 1,
          borderColor: colors.borderStrong,
        }}
      >
        <Sparkles size={12} color={colors.simulatedChipText} aria-hidden />
        <Txt variant="small" color={colors.simulatedChipText}>
          Simulated data
        </Txt>
      </View>
      <Txt variant="small" tone="subtle">
        {freshness}
      </Txt>
    </View>
  );
}
