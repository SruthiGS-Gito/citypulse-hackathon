import { Navigation } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { openDirections } from '../directions';
import { space } from '../tokens/layout';
import { useTheme } from '../theme';
import { Txt } from './Txt';

/** "Directions" (opens Google Maps in a new tab, by place name). 44 px tall, icon + text. */
export function DirectionsButton({ name, compact = false }: { name: string; compact?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Directions to ${name} in Google Maps (opens a new tab)`}
      onPress={(e) => {
        e.stopPropagation?.();
        openDirections(name);
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: space[1.5],
        minHeight: 44,
        paddingHorizontal: compact ? space[2] : space[3],
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        backgroundColor: pressed ? colors.glassStrong : 'transparent',
      })}
    >
      <Navigation size={15} color={colors.accent} aria-hidden />
      <Txt variant="small" color={colors.accent} style={{ fontWeight: '700' }}>
        Directions
      </Txt>
    </Pressable>
  );
}
