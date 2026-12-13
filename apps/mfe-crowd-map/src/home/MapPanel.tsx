import { ArrowRight, Map as MapIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { CrowdLegend, GlassCard, SimulatedChip, space, Txt, useTheme, type Attraction } from '@citypulse/shared';
import { SchematicMap } from '../map/SchematicMap';

/** Home "Explore the City" panel: schematic map with 3 callouts, legend, zoom, link to Explore. */
export function MapPanel({
  items,
  calloutIds,
  selectedId,
  onSelect,
  onOpen,
  onViewFullMap,
  height,
}: {
  items: Attraction[];
  calloutIds: string[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  onViewFullMap: () => void;
  height: number;
}) {
  const { colors } = useTheme();
  return (
    <GlassCard padded={false} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space[5], paddingBottom: space[3], gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2.5] }}>
          <MapIcon size={22} color={colors.accent} aria-hidden />
          <Txt variant="h3">Explore the City</Txt>
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="View full map"
          onPress={onViewFullMap}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 44, paddingHorizontal: space[1] }}
        >
          <Txt variant="bodyStrong" color={colors.accent}>
            View full map
          </Txt>
          <ArrowRight size={16} color={colors.accent} aria-hidden />
        </Pressable>
      </View>
      <View style={{ height, marginHorizontal: space[3] }}>
        <SchematicMap items={items} calloutIds={calloutIds} selectedId={selectedId} onPinPress={onSelect} onCalloutPress={onOpen} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[2], paddingHorizontal: space[5], paddingVertical: space[3] }}>
        <CrowdLegend />
        <Txt variant="caption" tone="subtle">
          Approximate positions, not to scale
        </Txt>
      </View>
      <View style={{ paddingHorizontal: space[5], paddingBottom: space[4] }}>
        <SimulatedChip freshness="Pin colours from simulated gate scans" />
      </View>
    </GlassCard>
  );
}
