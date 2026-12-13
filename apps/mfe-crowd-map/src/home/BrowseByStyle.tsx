import { Pressable, ScrollView, View } from 'react-native';
import {
  allTags,
  aspect,
  Chip,
  CoverPhoto,
  glassBlur,
  hasTag,
  Illustration,
  photosFor,
  radius,
  space,
  Txt,
  useTheme,
  type Attraction,
  type Photo,
} from '@citypulse/shared';
import { PlaceTile } from './PlaceRow';

/**
 * Taste browsing: a row of style tiles (each with a real photo of a matching place, or an
 * illustration), the same tags as filter chips, and the matching places once one is chosen.
 * Every tag comes from the data and cites a source (docs/SOURCES.md); nothing is invented here.
 */
export function BrowseByStyle({
  items,
  photos,
  selected,
  onSelect,
  onOpen,
  scroll,
  showStatus,
}: {
  items: Attraction[];
  photos: Photo[];
  selected: string | null;
  onSelect: (tag: string | null) => void;
  onOpen: (id: string) => void;
  scroll: boolean;
  showStatus: boolean;
}) {
  const tags = allTags(items);
  if (tags.length === 0) return null;
  const matches = selected ? items.filter((a) => hasTag(a, selected)) : [];
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ gap: space[1] }}>
        <Txt variant="h3" accessibilityRole="header">
          Browse by style
        </Txt>
        <Txt variant="small" tone="subtle">
          Tags come from cited sources only.
        </Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Filter places by style" contentContainerStyle={{ gap: space[2] }}>
        <Chip label="All styles" selected={selected === null} onPress={() => onSelect(null)} />
        {tags.map((t) => (
          <Chip key={t.label} label={`${t.label} (${t.count})`} selected={selected === t.label} onPress={() => onSelect(selected === t.label ? null : t.label)} />
        ))}
      </ScrollView>

      {selected === null ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[3], paddingRight: space[4] }}>
          {tags.map((t) => {
            const first = items.find((a) => hasTag(a, t.label) && photosFor(photos, a.id).length > 0) ?? items.find((a) => hasTag(a, t.label))!;
            return <StyleTile key={t.label} label={t.label} count={t.count} place={first} photo={photosFor(photos, first.id)[0]} onPress={() => onSelect(t.label)} />;
          })}
        </ScrollView>
      ) : (
        <View style={{ gap: space[2] }}>
          <Txt variant="small" tone="muted" accessibilityLiveRegion="polite" aria-live="polite">
            {`${matches.length} ${matches.length === 1 ? 'place' : 'places'} tagged "${selected}"`}
          </Txt>
          {scroll ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[3], paddingRight: space[4] }}>
              {matches.map((a) => (
                <PlaceTile key={a.id} a={a} photos={photos} onOpen={onOpen} width={260} showStatus={showStatus} />
              ))}
            </ScrollView>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
              {matches.map((a) => (
                <View key={a.id} style={{ width: '31%', minWidth: 240, flexGrow: 1, maxWidth: 360 }}>
                  <PlaceTile a={a} photos={photos} onOpen={onOpen} showStatus={showStatus} />
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function StyleTile({ label, count, place, photo, onPress }: { label: string; count: number; place: Attraction; photo?: Photo; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${count} ${count === 1 ? 'place' : 'places'}. Show them.`}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: 180,
          borderRadius: radius.xl,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: pressed ? colors.accent : colors.glassBorder,
          backgroundColor: colors.glass,
        },
        glassBlur(),
      ]}
    >
      <View style={{ width: '100%', aspectRatio: aspect.photo }}>
        {photo ? <CoverPhoto photo={photo} height="100%" /> : <Illustration category={place.category} height="100%" />}
      </View>
      <View style={{ padding: space[3], gap: 2 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {label}
        </Txt>
        <Txt variant="small" tone="subtle">
          {`${count} ${count === 1 ? 'place' : 'places'}`}
        </Txt>
      </View>
    </Pressable>
  );
}
