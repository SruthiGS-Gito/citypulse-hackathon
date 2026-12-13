import { Footprints } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import {
  COMPOUND,
  CoverPhoto,
  CrowdBadge,
  crowdRank,
  glassBlur,
  Illustration,
  radius,
  space,
  Txt,
  useTheme,
  walkLabel,
  walkMinutes,
  type Attraction,
  type Photo,
} from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';

/**
 * "Top Picks": the three quietest walkable places right now. With no crowd data anywhere,
 * places with a photo, then the closest to the Museum compound. Not personalised.
 */
export function pickTop(items: Attraction[], photos: Record<string, Photo>, n = 3): Attraction[] {
  const walk = (a: Attraction) => walkMinutes(COMPOUND, a.location) ?? 999;
  return [...items]
    .filter((a) => !a.dayTrip)
    .sort((a, b) => {
      const la = levelOf(a);
      const lb = levelOf(b);
      if (la && lb) return crowdRank[la] - crowdRank[lb] || (a.ratio ?? 0) - (b.ratio ?? 0);
      if (la || lb) return la ? -1 : 1;
      return Number(!!photos[b.id]) - Number(!!photos[a.id]) || walk(a) - walk(b);
    })
    .slice(0, n);
}

export function TopPicks({
  items,
  photos,
  onOpen,
  scroll,
}: {
  items: Attraction[];
  photos: Record<string, Photo>;
  onOpen: (id: string) => void;
  /** phone: horizontal scroll */
  scroll: boolean;
}) {
  const { colors } = useTheme();
  const picks = pickTop(items, photos);
  const cards = picks.map((a) => <PickCard key={a.id} a={a} photo={photos[a.id]} onOpen={onOpen} width={scroll ? 230 : undefined} />);
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: scroll ? 'column' : 'row', alignItems: scroll ? 'flex-start' : 'baseline', justifyContent: 'space-between', gap: space[1] }}>
        <Txt variant="h3">Top Picks for You</Txt>
        <Txt variant="small" color={colors.textSubtle}>
          Quietest right now · walk times from the Museum compound
        </Txt>
      </View>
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

function PickCard({ a, photo, onOpen, width }: { a: Attraction; photo?: Photo; onOpen: (id: string) => void; width?: number }) {
  const { colors } = useTheme();
  const walk = walkLabel(walkMinutes(COMPOUND, a.location));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.name}. ${walk}. Open details.`}
      onPress={() => onOpen(a.id)}
      style={({ pressed }) => [
        {
          flex: width ? undefined : 1,
          width,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: pressed ? colors.accent : colors.glassBorder,
          backgroundColor: colors.glass,
        },
        glassBlur(),
      ]}
    >
      <View style={{ width: '100%', aspectRatio: 16 / 9 }}>
        {photo ? <CoverPhoto photo={photo} height="100%" /> : <Illustration category={a.category} height="100%" label={`Illustration for ${a.name}. No verified photo yet.`} />}
      </View>
      <View style={{ padding: space[4], gap: space[2] }}>
        <Txt variant="h4" numberOfLines={1}>
          {a.name}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
          <CrowdBadge level={levelOf(a)} size="sm" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Footprints size={14} color={colors.textSubtle} aria-hidden />
            <Txt variant="small" tone="subtle">
              {walk}
            </Txt>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
