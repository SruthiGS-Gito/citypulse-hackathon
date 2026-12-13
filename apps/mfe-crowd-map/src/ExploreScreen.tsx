import { ChevronRight, Headphones, MapPin, MapPinOff, Search, Ticket, X } from 'lucide-react-native';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import {
  ago,
  api,
  Button,
  COMPOUND,
  DirectionsButton,
  ErrorState,
  Grid,
  IconButton,
  InfoButton,
  isSimulatedCrowd,
  LoadingSkeleton,
  Page,
  PhotoFrame,
  radius,
  Segmented,
  space,
  StatusWord,
  touch,
  Txt,
  useBreakpoint,
  useNow,
  useRequest,
  useSheet,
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
  elevation,
  PageHeader,
  SectionTitle,
} from '@citypulse/shared';
import { PlaceCard } from './home/PlaceCard';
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

/** Category AND tag AND search (name, category or tag). */
export function filterPlaces(items: Attraction[], filter: Filter, query: string, tag: string | null = null): Attraction[] {
  return items.filter((a) => (filter === 'All' || CATEGORIES[filter].includes(a.category)) && hasTag(a, tag) && matchesQuery(a, query));
}

const ANY = 'Any style';

/**
 * Explore: search, equal-width filters and time control above a real tile map (web; schematic on
 * native). Every pin is clickable; nearby pins cluster. The selected place opens a fixed-width
 * card: a side panel on laptop, a bottom sheet on phone. Places without a verified coordinate are
 * listed under the map, never guessed onto it.
 */
export function ExploreScreen({
  initialId,
  photos = [],
  onOpenDetails,
  listenIds = [],
  onListen,
  onOpenAudio,
  onBookPass,
}: {
  initialId?: string;
  photos?: Photo[];
  onOpenDetails: (id: string) => void;
  /** places that are stops on an audio walk (the shell asks the Audio Guide module) */
  listenIds?: string[];
  /** start that stop in the mini player without leaving the map */
  onListen?: (id: string) => void;
  /** open the Audio page */
  onOpenAudio?: () => void;
  /** open the pass screen for this place */
  onBookPass?: (id: string) => void;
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

  let content;
  if (places.status === 'loading') content = <LoadingSkeleton blocks={[48, 48, 520]} />;
  else if (places.status === 'error') content = <ErrorState title="Can't load the map" message="The CityPulse server didn't respond." onRetry={places.reload} />;
  else {
    const shown = filterPlaces(places.data, filter, query, tag);
    const tags = allTags(places.data);
    const onMap = shown.filter(hasVerifiedLocation);
    const offMap = shown.filter((a) => !hasVerifiedLocation(a));
    const sel = onMap.find((a) => a.id === selected);
    const card = sel ? (
      <SelectedPlace
        a={sel}
        photo={photoById[sel.id]}
        stale={places.stale}
        sheet={!isLaptop}
        onClose={() => setSelected(undefined)}
        onDetails={() => onOpenDetails(sel.id)}
        canListen={!!onListen && listenIds.includes(sel.id)}
        onListen={() => onListen?.(sel.id)}
        onOpenAudio={onOpenAudio}
        onBookPass={onBookPass ? () => onBookPass(sel.id) : undefined}
      />
    ) : null;
    const clear = () => {
      setTag(null);
      setQuery('');
      setFilter('All');
    };
    content = (
      <>
        <View style={{ gap: space[3] }}>
          <SearchField query={query} onQuery={setQuery} />
          <View style={{ flexDirection: isLaptop ? 'row' : 'column', gap: space[3], flexWrap: 'wrap' }}>
            <View style={{ width: '100%', maxWidth: 480 }}>
              <Segmented label="Type of place" segments={FILTERS.map((f) => ({ value: f, label: f }))} value={filter} onChange={setFilter} />
            </View>
            <TimeSelector value={when} onChange={setWhen} timeline={timeline} error={timelineError} />
          </View>
          {tags.length > 0 && (
            <Segmented
              label="Filter by style"
              scroll
              segmentWidth={168}
              segments={[{ value: ANY, label: ANY }, ...tags.map((t) => ({ value: t.label, label: t.label, a11y: `${t.label}, ${t.count}` }))]}
              value={tag ?? ANY}
              onChange={(v) => setTag(v === ANY ? null : v)}
            />
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'stretch' }}>
          <View style={{ flex: 1, minWidth: 0, height: isLaptop ? 560 : 480, borderRadius: radius.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
            <TileMap
              items={onMap}
              selectedId={sel?.id}
              onPinPress={setSelected}
              route={walkIds}
              controlsSide="right"
              overlay={
                <>
                  {shown.length === 0 && (
                    <View style={{ position: 'absolute', top: '40%', left: space[4], right: space[4], alignItems: 'center', gap: space[2] }}>
                      <View style={{ padding: space[4], gap: space[2], alignItems: 'center', borderRadius: radius.card, backgroundColor: colors.surface, ...elevation[2] }}>
                        <Txt variant="bodyStrong">No place matches this search and filter.</Txt>
                        <Button kind="neutral" label="Clear filters" onPress={clear} />
                      </View>
                    </View>
                  )}
                  {isLaptop && card}
                </>
              }
            />
          </View>
        </View>

        {/* phone: the card sits under the map (not over it), so every pin stays tappable */}
        {!isLaptop && card}

        {offMap.length > 0 && (
          <View style={{ gap: space[3], alignItems: 'center' }}>
            <View style={{ alignItems: 'center', gap: space[1] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                <MapPinOff size={18} color={colors.textMuted} aria-hidden />
                <SectionTitle>Not on the map</SectionTitle>
              </View>
              <Txt variant="small" tone="muted" style={{ textAlign: 'center' }}>
                Their location isn&apos;t verified yet, so we don&apos;t guess a pin.
              </Txt>
            </View>
            {/* as wide as its cards (up to 4 a row), centred under the heading */}
            <View style={{ width: '100%', maxWidth: Math.min(4, offMap.length) * 304 - 24 }}>
              <Grid min={280}>
                {offMap.map((a) => (
                  <PlaceCard key={a.id} a={a} photo={photoById[a.id]} onOpen={onOpenDetails} centered action={<DirectionsButton name={a.name} />} />
                ))}
              </Grid>
            </View>
          </View>
        )}
      </>
    );
  }

  return (
    <Page>
      <PageHeader title="Explore" subtitle="Find a place on the map and see how busy it is" />
      {content}
    </Page>
  );
}

function SearchField({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        maxWidth: 480,
        height: touch.min + 4,
        paddingHorizontal: space[3],
        borderRadius: radius.control,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <Search size={18} color={colors.textMuted} aria-hidden />
      <TextInput
        value={query}
        onChangeText={(t) => onQuery(t.slice(0, 60))}
        maxLength={60}
        placeholder="Search places or styles"
        placeholderTextColor={colors.textSubtle}
        accessibilityLabel="Search places on the map"
        autoCorrect={false}
        style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 14, fontFamily: 'Inter_500Medium', height: touch.min, outlineStyle: 'none' } as never}
      />
      {query !== '' && (
        <IconButton label="Clear search" onPress={() => onQuery('')} size={36}>
          <X size={16} color={colors.textMuted} aria-hidden />
        </IconButton>
      )}
    </View>
  );
}

/** The selected place: 360 px side panel (laptop) or bottom sheet (phone). Buttons wrap, never clip. */
function SelectedPlace({
  a,
  photo,
  stale,
  sheet,
  onClose,
  onDetails,
  canListen,
  onListen,
  onOpenAudio,
  onBookPass,
}: {
  a: Attraction;
  photo?: Photo;
  stale: boolean;
  sheet: boolean;
  onClose: () => void;
  onDetails: () => void;
  canListen: boolean;
  onListen: () => void;
  onOpenAudio?: () => void;
  onBookPass?: () => void;
}) {
  const { colors } = useTheme();
  const now = useNow(5000);
  const level = levelOf(a);
  useSheet(sheet); // the shell hides its floating ticket button while this sheet is open
  const walk = a.dayTrip ? 'Day trip' : `${walkLabel(walkMinutes(COMPOUND, a.location))}`;
  // 768 px+: overlay on the map, bottom-left, max 360 px; it scrolls inside if the map is short
  const box = sheet
    ? { width: '100%' as const }
    : { position: 'absolute' as const, left: space[3], bottom: space[3], width: 360, maxWidth: '90%' as const, maxHeight: '94%' as const, overflowY: 'auto' as const, ...elevation[3] };
  // phone: bring the card into view under the map when a pin is tapped
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!sheet) return;
    (ref.current as unknown as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [sheet, a.id]);
  return (
    <View
      ref={ref}
      accessibilityLabel={`${a.name}: selected place`}
      {...({ dataSet: { popover: 'true' } } as object)}
      style={{ ...box, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }}
    >
      {!sheet && <PhotoFrame photo={photo} category={a.category} name={a.name} ratio="wide" />}
      <View style={{ padding: space[4], gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
          {sheet && (
            <View style={{ width: 72, borderRadius: radius.control, overflow: 'hidden' }}>
              <PhotoFrame photo={photo} category={a.category} name={a.name} ratio="square" caption={false} />
            </View>
          )}
          <View style={{ flex: 1, gap: space[1] }}>
            <Txt variant="h3">
              {a.name}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
              <StatusWord level={level} />
              <Txt variant="small" tone="subtle">
                {walk}
              </Txt>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <InfoButton label="Crowd details">
              <Txt variant="h4">About this level</Txt>
              <Txt variant="small" tone="muted">
                {level && a.crowd.updatedAt ? `${stale ? 'Last update' : 'Updated'} ${ago(a.crowd.updatedAt, now)}.` : 'No gate scans in the last 45 minutes.'}
                {level && a.crowd.percent !== null ? ` About ${a.crowd.percent.toFixed(0)}% of capacity.` : ''}
              </Txt>
              <Txt variant="small" tone="muted">
                {isSimulatedCrowd(a.crowd) || !level ? 'Source: gate scans (demo data, simulated).' : 'Source: gate scans.'} Walk time is from the Museum compound.
              </Txt>
            </InfoButton>
            <IconButton label="Close" onPress={onClose}>
              <X size={18} color={colors.textMuted} aria-hidden />
            </IconButton>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {canListen ? (
            <View style={{ flexDirection: 'row', borderRadius: radius.control, borderWidth: 1, borderColor: colors.borderStrong, overflow: 'hidden' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Listen to ${a.name} in the mini player`}
                onPress={onListen}
                style={(s) => ({ height: touch.min, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], backgroundColor: (s as { hovered?: boolean }).hovered ? colors.surfaceMuted : colors.surface })}
              >
                <Headphones size={16} color={colors.text} aria-hidden />
                <Txt variant="bodyStrong">Listen</Txt>
              </Pressable>
              {onOpenAudio && (
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Open the Audio page"
                  onPress={onOpenAudio}
                  style={(s) => ({ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: colors.border, backgroundColor: (s as { hovered?: boolean }).hovered ? colors.surfaceMuted : colors.surface })}
                >
                  <ChevronRight size={16} color={colors.text} aria-hidden />
                </Pressable>
              )}
            </View>
          ) : (
            <View accessible accessibilityLabel="Audio coming soon for this place" style={{ height: touch.min, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, opacity: 0.7 }}>
              <Headphones size={16} color={colors.textSubtle} aria-hidden />
              <Txt variant="small" tone="subtle">
                Audio coming soon
              </Txt>
            </View>
          )}
          <DirectionsButton name={a.name} />
          {onBookPass && <Button label="Book pass" icon={<Ticket size={16} color={colors.onPrimary} aria-hidden />} onPress={onBookPass} />}
        </View>
        <Pressable accessibilityRole="link" onPress={onDetails} style={{ height: touch.min, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt variant="bodyStrong" color={colors.accent}>
            More about {a.name}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}
