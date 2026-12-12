import { Sparkles } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { radius, space } from '../tokens/layout';
import { Txt } from './Txt';

/**
 * Honesty label. Shown next to every crowd value.
 * `freshness` says where the number came from (e.g. "Seed snapshot" until the live pipeline exists).
 */
export function SimulatedChip({ freshness = 'Seed snapshot, not live' }: { freshness?: string }) {
  const { colors } = useTheme();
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
