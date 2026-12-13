import { Footprints } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import {
  COMPOUND,
  CrowdBadge,
  DirectionsButton,
  glassBlur,
  radius,
  space,
  Txt,
  useTheme,
  walkLabel,
  walkMinutes,
  type Attraction,
  type Photo,
  PlaceGallery,
  photosFor,
  tagsOf,
} from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';
import { homeWord } from './homePicks';

/** Three more places: image, name, one status word, walk time. Nothing else. */
export function PlaceRow({
  items,
  photos,
  onOpen,
  scroll,
  showStatus,
}: {
  items: Attraction[];
  photos: Photo[];
  onOpen: (id: string) => void;
  scroll: boolean;
  /** false when no place has live data: the walk time alone, no wall of "No live data" */
  showStatus: boolean;
}) {
  const cards = items.map((a) => (
    <PlaceTile key={a.id} a={a} photos={photos} onOpen={onOpen} width={scroll ? 260 : undefined} showStatus={showStatus} />
  ));
  return (
    <View style={{ gap: space[3] }}>
      <Txt variant="h3">Also nearby</Txt>
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[3], paddingRight: space[4] }}>
          {cards}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: 'row', gap: space[4] }}>{cards}</View>
      )}
    </View>
  );
}

/**
 * A place card: photo gallery (swipe or arrows, fullscreen, credit) or a labelled illustration,
 * then name, verified tags, status and walk time. The gallery sits beside the "open" button, not
 * inside it, so no control is nested in another.
 */
export function PlaceTile({
  a,
  photos,
  onOpen,
  width,
  showStatus,
}: {
  a: Attraction;
  photos: Photo[];
  onOpen: (id: string) => void;
  width?: number;
  showStatus: boolean;
}) {
  const { colors } = useTheme();
  const level = levelOf(a);
  const walk = walkLabel(walkMinutes(COMPOUND, a.location));
  const tags = tagsOf(a);
  return (
    <View
      style={[
        {
          flex: width ? undefined : 1,
          width,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.glassBorder,
          backgroundColor: colors.glass,
          padding: space[2],
          gap: space[1],
        },
        glassBlur(),
      ]}
    >
      <PlaceGallery photos={photosFor(photos, a.id)} name={a.name} category={a.category} ratio="wide" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${a.name}${showStatus ? `, ${homeWord(level)}` : ''}, ${walk}. Open details.`}
        onPress={() => onOpen(a.id)}
        style={({ pressed }) => ({ padding: space[2], gap: space[2], borderRadius: radius.lg, backgroundColor: pressed ? colors.surfaceMuted : 'transparent' })}
      >
        <Txt variant="h4" numberOfLines={1}>
          {a.name}
        </Txt>
        {tags.length > 0 && (
          <Txt variant="small" tone="subtle" numberOfLines={1}>
            {tags.map((t) => t.label).join(' · ')}
          </Txt>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
          {showStatus && <CrowdBadge level={level} size="sm" word={homeWord(level)} />}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Footprints size={14} color={colors.textSubtle} aria-hidden />
            <Txt variant="small" tone="subtle">
              {walk}
            </Txt>
          </View>
        </View>
      </Pressable>
      <View style={{ paddingHorizontal: space[2], paddingBottom: space[1] }}>
        <DirectionsButton name={a.name} compact />
      </View>
    </View>
  );
}
