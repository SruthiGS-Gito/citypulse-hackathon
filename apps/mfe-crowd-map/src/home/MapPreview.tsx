import { ArrowRight, Map as MapIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { GlassCard, space, Txt, useTheme, type Attraction } from '@citypulse/shared';
import { TileMap } from '../map/TileMap';
import { homeWord } from './homePicks';

/** Compact Home map: only the places shown above (max 4), labelled, plus "Open map". */
export function MapPreview({
  items,
  noData,
  onOpen,
  onOpenMap,
  height,
}: {
  items: Attraction[];
  noData: boolean;
  onOpen: (id: string) => void;
  onOpenMap: () => void;
  height: number;
}) {
  const { colors } = useTheme();
  // only places with a verified coordinate are drawn (docs/SOURCES.md)
  const shown = items.filter((a) => a.locationStatus === 'VERIFIED_APPROX').slice(0, 4);
  return (
    <GlassCard padded={false} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[4], paddingVertical: space[2], gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <MapIcon size={18} color={colors.accent} aria-hidden />
          <Txt variant="h4">On the map</Txt>
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Open map"
          onPress={onOpenMap}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 44, paddingHorizontal: space[1] }}
        >
          <Txt variant="bodyStrong" color={colors.accent}>
            Open map
          </Txt>
          <ArrowRight size={16} color={colors.accent} aria-hidden />
        </Pressable>
      </View>
      <View style={{ height, marginHorizontal: space[3], marginBottom: space[3] }}>
        <TileMap
          items={shown}
          interactive={false}
          // no live data: the card above says it once, so pins show names only
          wordFor={noData ? () => '' : homeWord}
          onPinPress={onOpen}
        />
      </View>
    </GlassCard>
  );
}
