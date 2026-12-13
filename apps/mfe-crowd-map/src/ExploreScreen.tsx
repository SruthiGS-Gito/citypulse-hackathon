import { ArrowRight, Clock, MapPinOff, Search, X, Headphones } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import {
  ago,
  api,
  Button,
  Chip,
  COMPOUND,
  CoverPhoto,
  CrowdBadge,
  DirectionsButton,
  ErrorState,
  glassBlur,
  Illustration,
  liveOf,
  LiveChip,
  LoadingSkeleton,
  radius,
  SimulatedChip,
  space,
  Txt,
  useBreakpoint,
  useNow,
  useRequest,
  useTheme,
  walkLabel,
  walkMinutes,
  type Attraction,
  type Photo,
  TimeSelector,
  useAttractionsAt,
  type TimeChoice,
  allTags,
  hasTag,
  matchesQuery,
} from '@citypulse/shared';
import { levelOf } from './map/SchematicMap';
import { TileMap } from './map/TileMap';

/** Only places whose coordinate was read from Wikipedia or OpenStreetMap go on the map. */
export const hasVerifiedLocation = (a: Attraction) => a.locationStatus === 'VERIFIED_APPROX';

export type Filter = 'All' | 'Museums' | 'Palaces' | 'Gardens';
export const FILTERS: Filter[] = ['All', 'Museums', 'Palaces', 'Gardens'];
const CATEGORIES: Record<Exclude<Filter, 'All'>, string[]> = {
  Museums: ['museum', 'science museum', 'planetarium', 'art gallery'],
  Palaces: ['palace museum', 'palace grounds'],
  Gardens: ['zoo', 'tourist village'],
};

/** Category chip AND tag chip AND search (name, category or tag). */
export function filterPlaces(items: Attraction[], filter: Filter, query: string, tag: string | null = null): Attraction[] {
  return items.filter((a) => (filter === 'All' || CATEGORIES[filter].includes(a.category)) && hasTag(a, tag) && matchesQuery(a, query));
}

/** Explore: real tile map (web; schematic on native), search, category chips, live chip, tap a pin
 * for a card. Places without a verified coordinate are listed under the map instead. */
export function ExploreScreen({
  initialId,
  photos = [],
  onOpenDetails,
  listenIds = [],
  onListen,
}: {
  initialId?: string;
  photos?: Photo[];
  onOpenDetails: (id: string) => void;
  /** places that are stops on an audio walk (the shell asks the Audio Guide module) */
  listenIds?: string[];
  /** queue that stop in the mini player without leaving the map */
  onListen?: (id: string) => void;
}) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const [when, setWhen] = useState<TimeChoice>('now');
  const { places, timeline, timelineError } = useAttractionsAt(when);
  const walk = useRequest((s) => api.walk('walk-museum-compound', 'en', s), []);
  const walkIds = walk.status === 'success' ? walk.data.stops.map((st) => st.attractionId) : [];
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | undefined>(initialId);
  // first photo of each place is its cover
  const photoById = Object.fromEntries([...photos].reverse().map((p) => [p.attractionId, p]));

  if (places.status === 'loading') return <LoadingSkeleton blocks={[600]} />;
  if (places.status === 'error')
    return <ErrorState title="Can't load the map" message="The CityPulse server didn't respond." onRetry={places.reload} />;

  const shown = filterPlaces(places.data, filter, query, tag);
  const tags = allTags(places.data);

  const onMap = shown.filter(hasVerifiedLocation);
  const offMap = shown.filter((a) => !hasVerifiedLocation(a));
  const sel = onMap.find((a) => a.id === selected);

  return (
    <View style={{ flex: 1, gap: space[3] }}>
      <View style={{ flex: 1, borderRadius: isLaptop ? radius['2xl'] : 0, overflow: 'hidden', borderWidth: isLaptop ? 1 : 0, borderColor: colors.glassBorder }}>
        <TileMap
          items={onMap}
          selectedId={sel?.id}
          onPinPress={setSelected}
          route={walkIds}
          controlsSide="right"
          overlay={
            <>
              <View style={{ position: 'absolute', top: space[3], left: space[3], right: isLaptop ? 72 : space[3] + 52, gap: space[2.5] }}>
                <SearchField query={query} onQuery={setQuery} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
                  {FILTERS.map((f) => (
                    <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />
                  ))}
                  <LiveChip live={liveOf(places)} label="Live Crowd" />
                </View>
                {tags.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Filter by style" contentContainerStyle={{ gap: space[2], alignItems: 'center' }}>
                    {tags.map((t) => (
                      <Chip key={t.label} label={`${t.label} (${t.count})`} selected={tag === t.label} onPress={() => setTag(tag === t.label ? null : t.label)} />
                    ))}
                  </ScrollView>
                )}
                <View
                  style={{
                    alignSelf: 'flex-start',
                    maxWidth: 560,
                    padding: space[1.5],
                    borderRadius: 14,
                    backgroundColor: colors.glassStrong,
                    borderWidth: 1,
                    borderColor: colors.glassBorder,
                  }}
                >
                  <TimeSelector value={when} onChange={setWhen} timeline={timeline} error={timelineError} />
                </View>
              </View>
              {shown.length === 0 && (
                <View style={{ position: 'absolute', top: '45%', left: 0, right: 0, alignItems: 'center' }}>
                  <Txt tone="muted">No place matches this search and filter.</Txt>
                  {(tag || query || filter !== 'All') && (
                    <Button
                      kind="neutral"
                      label="Clear filters"
                      onPress={() => {
                        setTag(null);
                        setQuery('');
                        setFilter('All');
                      }}
                      style={{ marginTop: space[2] }}
                    />
                  )}
                </View>
              )}
              {sel && (
                <PlaceCard
                  a={sel}
                  photo={photoById[sel.id]}
                  stale={places.stale}
                  onClose={() => setSelected(undefined)}
                  onDetails={() => onOpenDetails(sel.id)}
                  onListen={onListen && listenIds.includes(sel.id) ? () => onListen(sel.id) : undefined}
                  wide={isLaptop}
                />
              )}
            </>
          }
        />
      </View>
      {offMap.length > 0 && <UnverifiedList items={offMap} onOpenDetails={onOpenDetails} />}
    </View>
  );
}

/** Places we could not place reliably: shown as a list, never as a guessed pin. */
function UnverifiedList({ items, onOpenDetails }: { items: Attraction[]; onOpenDetails: (id: string) => void }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  return (
    <View style={{ gap: space[2], paddingHorizontal: isLaptop ? 0 : space[3], paddingBottom: isLaptop ? 0 : space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <MapPinOff size={16} color={colors.textMuted} aria-hidden />
        <Txt variant="small" tone="muted">
          Not on the map: location not verified
        </Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
        {items.map((a) => (
          <View
            key={a.id}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingLeft: space[3], paddingRight: space[1], borderRadius: radius.lg, borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: colors.glass }}
          >
            <Pressable accessibilityRole="button" accessibilityLabel={`${a.name}, location not verified. Open details.`} onPress={() => onOpenDetails(a.id)} style={{ minHeight: 44, justifyContent: 'center', gap: 2 }}>
              <Txt variant="bodyStrong">{a.name}</Txt>
              <CrowdBadge level={levelOf(a)} size="sm" />
            </Pressable>
            <DirectionsButton name={a.name} compact />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function SearchField({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2.5],
          maxWidth: 520,
          minHeight: 48,
          paddingHorizontal: space[4],
          borderRadius: radius.full,
          backgroundColor: colors.glassStrong,
          borderWidth: 1,
          borderColor: colors.glassBorder,
        },
        glassBlur(12),
      ]}
    >
      <Search size={18} color={colors.textMuted} aria-hidden />
      <TextInput
        value={query}
        onChangeText={(t) => onQuery(t.slice(0, 60))}
        maxLength={60}
        placeholder="Search places or styles…"
        placeholderTextColor={colors.textSubtle}
        accessibilityLabel="Search attractions on the map"
        autoCorrect={false}
        style={{ flex: 1, color: colors.text, fontSize: 15, fontFamily: 'Inter_500Medium', paddingVertical: space[3], outlineStyle: 'none' } as never}
      />
      {query !== '' && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onQuery('')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <X size={18} color={colors.textMuted} />
        </Pressable>
      )}
    </View>
  );
}

function PlaceCard({
  a,
  photo,
  stale,
  onClose,
  onDetails,
  onListen,
  wide,
}: {
  a: Attraction;
  photo?: Photo;
  stale: boolean;
  onClose: () => void;
  onDetails: () => void;
  onListen?: () => void;
  wide: boolean;
}) {
  const { colors } = useTheme();
  const now = useNow(1000);
  const level = levelOf(a);
  const updated = level && a.crowd.updatedAt ? `${stale ? 'Last update' : 'Updated'} ${ago(a.crowd.updatedAt, now)}` : 'No scans in the last 45 min';
  return (
    <View
      accessibilityLabel={`${a.name} card`}
      style={[
        {
          position: 'absolute',
          bottom: space[3],
          right: space[3],
          left: wide ? undefined : space[3],
          width: wide ? 360 : undefined,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
          backgroundColor: colors.glassStrong,
          borderWidth: 1,
          borderColor: colors.glassBorder,
        },
        glassBlur(16),
      ]}
    >
      <View style={{ flexDirection: 'row', gap: space[3], padding: space[3] }}>
        <View style={{ width: 92, aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden' }}>
          {photo ? <CoverPhoto photo={photo} height="100%" /> : <Illustration category={a.category} height="100%" label={`Illustration for ${a.name}. No verified photo yet.`} />}
        </View>
        <View style={{ flex: 1, gap: space[1.5] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2] }}>
            <Txt variant="h4" style={{ flex: 1 }} numberOfLines={2}>
              {a.name}
            </Txt>
            <Pressable accessibilityRole="button" accessibilityLabel="Close card" onPress={onClose} style={{ minHeight: 44, paddingHorizontal: space[2], flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} color={colors.textMuted} aria-hidden />
              <Txt variant="small" tone="muted">
                Close
              </Txt>
            </Pressable>
          </View>
          <CrowdBadge level={level} size="sm" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Clock size={13} color={stale ? colors.danger : colors.textSubtle} aria-hidden />
            <Txt variant="small" tone={stale ? 'danger' : 'subtle'}>
              {updated}
              {level && a.crowd.percent !== null ? ` · ${a.crowd.percent.toFixed(0)}%` : ''}
            </Txt>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[3], paddingBottom: space[3], gap: space[2] }}>
        <Txt variant="small" tone="subtle" style={{ flexShrink: 1 }}>
          {walkLabel(walkMinutes(COMPOUND, a.location))} from the compound
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space[2] }}>
          {onListen && <Button label="Listen" kind="neutral" icon={<Headphones size={16} color={colors.text} />} onPress={onListen} style={{ minHeight: 44, paddingVertical: space[2] }} />}
          <DirectionsButton name={a.name} compact />
          <Button label="Details" icon={<ArrowRight size={16} color={colors.onPrimary} />} onPress={onDetails} style={{ minHeight: 44, paddingVertical: space[2] }} />
        </View>
      </View>
      <View style={{ paddingHorizontal: space[3], paddingBottom: space[3] }}>
        <SimulatedChip freshness="From simulated gate scans" />
      </View>
    </View>
  );
}
