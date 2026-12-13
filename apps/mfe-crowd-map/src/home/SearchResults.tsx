import { Pressable, View } from 'react-native';
import { matchesQuery, CoverPhoto, CrowdBadge, GlassCard, Illustration, radius, space, Txt, useTheme, type Attraction, type Photo } from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';

/** Local filter over the attraction list already on screen. No network calls. */
export function filterAttractions(items: Attraction[], query: string): Attraction[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return items.filter((a) => matchesQuery(a, q)).slice(0, 6);
}

export function SearchResults({
  query,
  items,
  photos,
  onOpen,
}: {
  query: string;
  items: Attraction[];
  photos: Record<string, Photo>;
  onOpen: (id: string) => void;
}) {
  const { colors } = useTheme();
  const hits = filterAttractions(items, query);
  return (
    <GlassCard style={{ gap: space[2] }} accessibilityLabel={`Search results for ${query}`}>
      <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
        {hits.length === 0 ? `No place matches "${query.trim()}".` : `${hits.length} match${hits.length === 1 ? '' : 'es'}`}
      </Txt>
      {hits.map((a) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          accessibilityLabel={`${a.name}. Open details.`}
          onPress={() => onOpen(a.id)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[3],
            padding: space[2],
            borderRadius: radius.lg,
            backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
          })}
        >
          <View style={{ width: 64, aspectRatio: 4 / 3, borderRadius: radius.md, overflow: 'hidden' }}>
            {photos[a.id] ? <CoverPhoto photo={photos[a.id]} height="100%" /> : <Illustration category={a.category} height="100%" />}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="bodyStrong">{a.name}</Txt>
            <Txt variant="small" tone="subtle" style={{ textTransform: 'capitalize' }}>
              {a.category}
              {a.dayTrip ? ' · day trip' : ''}
            </Txt>
          </View>
          <CrowdBadge level={levelOf(a)} size="sm" />
        </Pressable>
      ))}
    </GlassCard>
  );
}
