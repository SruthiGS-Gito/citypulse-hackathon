import { ArrowRight, MapPin } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  api,
  brand,
  Button,
  Card,
  crowdRank,
  CrowdBadge,
  CrowdMeter,
  EmptyState,
  ErrorState,
  Illustration,
  LoadingSkeleton,
  radius,
  space,
  Txt,
  useBreakpoint,
  usePolling,
  useRequest,
  useTheme,
  type Attraction,
  type Suggestion,
} from '@citypulse/shared';
import { PlanMyTime } from './PlanMyTime';

export interface HomeScreenProps {
  /** Wallet widget placed by the shell (MFEs don't import each other). */
  passSlot?: ReactNode;
  onOpenAttraction: (id: string) => void;
}

function greeting(d: Date): string {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Busiest city attraction right now (day-trip items excluded). */
export function pickFeatured(items: Attraction[]): Attraction | undefined {
  return [...items]
    .filter((a) => !a.dayTrip)
    .sort(
      (a, b) =>
        (b.crowd.level ? crowdRank[b.crowd.level] : 0) - (a.crowd.level ? crowdRank[a.crowd.level] : 0) ||
        (b.ratio ?? 0) - (a.ratio ?? 0),
    )[0];
}

export function HomeScreen({ passSlot, onOpenAttraction }: HomeScreenProps) {
  const { isWide } = useBreakpoint();
  // Live: poll every 3 s; the last good answer stays on screen between polls.
  const attractions = usePolling((s) => api.attractions(s), 3000, []);
  const featured = attractions.status === 'success' ? pickFeatured(attractions.data) : undefined;
  const suggestions = useRequest(featured ? (s) => api.suggestions(featured.id, s) : null, [
    featured?.id,
    featured?.crowd.level,
  ]);
  const now = new Date();

  let body: ReactNode;
  if (attractions.status === 'loading') {
    body = <LoadingSkeleton blocks={[300, 180, 220]} />;
  } else if (attractions.status === 'error') {
    body = (
      <ErrorState
        title="Can't load crowd levels"
        message="The CityPulse server didn't respond. Check that the BFF is running, then try again."
        onRetry={attractions.reload}
      />
    );
  } else if (!featured) {
    body = <EmptyState title="No attractions yet" message="The server returned an empty list." />;
  } else {
    const dayTrips = attractions.data.filter((a) => a.dayTrip);
    const left = (
      <View style={{ gap: space[7] }}>
        <FeaturedCard
          attraction={featured}
          stale={attractions.stale}
          suggestions={suggestions.status === 'success' ? suggestions.data : undefined}
          suggestionsLoading={suggestions.status === 'loading'}
          onOpen={onOpenAttraction}
        />
        <QuieterRow
          state={suggestions}
          attractions={attractions.data}
          originName={featured.name}
          onOpen={onOpenAttraction}
        />
        <LiveCrowdList items={attractions.data.filter((a) => !a.dayTrip)} stale={attractions.stale} onOpen={onOpenAttraction} />
        {dayTrips.length > 0 && <DayTrips items={dayTrips} onOpen={onOpenAttraction} />}
      </View>
    );
    const right = (
      <View style={{ gap: space[6] }}>
        {passSlot}
        <PlanMyTime />
      </View>
    );
    body = isWide ? (
      <View style={{ flexDirection: 'row', gap: space[6], alignItems: 'flex-start' }}>
        <View style={{ flex: 7, minWidth: 0 }}>{left}</View>
        <View style={{ flex: 5, minWidth: 0 }}>{right}</View>
      </View>
    ) : (
      <View style={{ gap: space[7] }}>
        {left}
        {right}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[12], gap: space[8] }}>
      <View style={{ gap: space[1] }}>
        <Txt variant="eyebrow" tone="muted">
          {brand.city} • {brand.region}
        </Txt>
        <Txt variant="display">{greeting(now)}</Txt>
        <Txt variant="small" tone="muted">
          {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })} •{' '}
          {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
        </Txt>
      </View>
      {body}
    </ScrollView>
  );
}

function FeaturedCard({
  attraction,
  stale,
  suggestions,
  suggestionsLoading,
  onOpen,
}: {
  attraction: Attraction;
  stale: boolean;
  suggestions?: Suggestion[];
  suggestionsLoading: boolean;
  onOpen: (id: string) => void;
}) {
  const { colors } = useTheme();
  const nearest = suggestions?.[0];
  return (
    <Card padded={false}>
      <View>
        <Illustration category={attraction.category} height={220} />
        <View
          style={{
            position: 'absolute',
            top: space[4],
            left: space[4],
            backgroundColor: 'rgba(12,10,9,0.8)',
            borderRadius: radius.full,
            paddingHorizontal: space[3],
            paddingVertical: space[1],
          }}
        >
          <Txt variant="eyebrow" color={colors.onPrimaryAccent}>
            Busiest right now
          </Txt>
        </View>
      </View>
      <View style={{ padding: space[6], gap: space[4] }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space[3] }}>
          <View style={{ flexShrink: 1 }}>
            <Txt variant="h2">{attraction.name}</Txt>
            <Txt variant="small" tone="muted" style={{ textTransform: 'capitalize', marginTop: 2 }}>
              {attraction.category}
            </Txt>
          </View>
          <CrowdBadge level={attraction.crowd.level} />
        </View>

        <View
          style={{
            backgroundColor: colors.surfaceMuted,
            borderRadius: radius.xl,
            padding: space[4],
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: space[3],
          }}
        >
          <View style={{ flex: 1, minWidth: 220, gap: space[1] }}>
            <Txt variant="small" tone="subtle">
              Live crowd (estimated occupancy)
            </Txt>
            <CrowdMeter state={attraction.crowd} capacity={attraction.capacity} stale={stale} />
          </View>
        </View>

        {suggestionsLoading && <Txt tone="muted">Finding quieter places nearby…</Txt>}
        {nearest && (
          <View
            style={{
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: colors.primary,
              padding: space[4],
              gap: space[3],
            }}
          >
            <View style={{ gap: 2 }}>
              <Txt variant="eyebrow" color={colors.primary}>
                Quieter nearby • {nearest.distanceKm.toFixed(1)} km away (approx.)
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                <Txt variant="bodyStrong">{nearest.name}</Txt>
                <CrowdBadge level={nearest.level} size="sm" />
              </View>
            </View>
            <Button
              label={`View ${nearest.name}`}
              icon={<ArrowRight size={16} color={colors.onPrimary} />}
              onPress={() => onOpen(nearest.id)}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        )}
        {suggestions && suggestions.length === 0 && (
          <Txt tone="muted">No quieter place within 5 km right now.</Txt>
        )}
      </View>
    </Card>
  );
}

function QuieterRow({
  state,
  attractions,
  originName,
  onOpen,
}: {
  state: ReturnType<typeof useRequest<Suggestion[]>>;
  attractions: Attraction[];
  originName: string;
  onOpen: (id: string) => void;
}) {
  const { colors } = useTheme();
  const byId = new Map(attractions.map((a) => [a.id, a]));
  return (
    <View style={{ gap: space[3] }} accessibilityLabel="Quieter alternatives right now">
      <View style={{ gap: space[1] }}>
        <Txt variant="h3">Quieter alternatives right now</Txt>
        <Txt variant="small" tone="muted">
          Within 5 km of {originName}. Distances are straight-line between approximate map points. Only places
          with recent crowd data are compared.
        </Txt>
      </View>
      {state.status === 'loading' && <LoadingSkeleton blocks={[180]} />}
      {state.status === 'error' && (
        <ErrorState title="Couldn't load suggestions" message="Try again in a moment." onRetry={state.reload} />
      )}
      {state.status === 'success' && state.data.length === 0 && (
        <EmptyState
          title="Nothing quieter nearby"
          message="No place within 5 km has recent crowd data showing it quieter right now."
        />
      )}
      {state.status === 'success' && state.data.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: space[4], paddingBottom: space[2] }}>
          {state.data.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`${s.name}, ${s.distanceKm.toFixed(1)} kilometres away`}
              onPress={() => onOpen(s.id)}
              style={({ pressed }) => ({
                width: 240,
                borderRadius: radius.xl,
                borderWidth: 1,
                borderColor: pressed ? colors.primary : colors.border,
                backgroundColor: colors.surface,
                overflow: 'hidden',
              })}
            >
              <Illustration category={byId.get(s.id)?.category ?? s.category} height={120} />
              <View style={{ padding: space[4], gap: space[2.5] }}>
                <Txt variant="h4" numberOfLines={2}>
                  {s.name}
                </Txt>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[2] }}>
                  <CrowdBadge level={s.level} size="sm" />
                  <Txt variant="small" tone="subtle">
                    {s.distanceKm.toFixed(1)} km
                  </Txt>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function DayTrips({ items, onOpen }: { items: Attraction[]; onOpen: (id: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ gap: space[1] }}>
        <Txt variant="h3">Day trip</Txt>
        <Txt variant="small" tone="muted">
          More than 5 km from every other stop, so it's never in walking suggestions or routes. Plan it as its own outing.
        </Txt>
      </View>
      {items.map((a) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          accessibilityLabel={`Day trip: ${a.name}`}
          onPress={() => onOpen(a.id)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[4],
            padding: space[4],
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <MapPin size={20} color={colors.textMuted} aria-hidden />
          <View style={{ flex: 1, gap: space[1] }}>
            <Txt variant="bodyStrong">{a.name}</Txt>
            <Txt variant="small" tone="muted" style={{ textTransform: 'capitalize' }}>
              {a.category} • day trip
            </Txt>
          </View>
          <CrowdBadge level={a.crowd.level} size="sm" />
        </Pressable>
      ))}
    </View>
  );
}

/** Every walkable place with its live level, quietest first. Updates with the 3 s poll. */
function LiveCrowdList({
  items,
  stale,
  onOpen,
}: {
  items: Attraction[];
  stale: boolean;
  onOpen: (id: string) => void;
}) {
  const { colors } = useTheme();
  const sorted = [...items].sort(
    (a, b) =>
      (a.crowd.level ? crowdRank[a.crowd.level] : 9) - (b.crowd.level ? crowdRank[b.crowd.level] : 9) ||
      (a.ratio ?? 1) - (b.ratio ?? 1),
  );
  return (
    <View style={{ gap: space[3] }}>
      <Txt variant="h3">Live crowd now</Txt>
      <Txt variant="small" tone="subtle">
        From gate scans, refreshed every 3 s.{stale ? ' Connection lost: showing the last update.' : ''}
      </Txt>
      <View style={{ gap: space[2] }}>
        {sorted.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`${a.name}. Open details.`}
            onPress={() => onOpen(a.id)}
            style={{
              padding: space[4],
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              gap: space[2],
            }}
          >
            <Txt variant="bodyStrong">{a.name}</Txt>
            <CrowdMeter state={a.crowd} capacity={a.capacity} compact stale={stale} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
