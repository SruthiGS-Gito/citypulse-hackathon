import { ArrowLeft, Clock, Expand, Footprints, Info, Users } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  setRecentPlace,
  ago,
  api,
  COMPOUND,
  CoverPhoto,
  CrowdBadge,
  DirectionsButton,
  crowdStyle,
  ErrorState,
  GlassCard,
  haversineKm,
  Illustration,
  LoadingSkeleton,
  palette,
  radius,
  RingGauge,
  SimulatedChip,
  space,
  Txt,
  useBreakpoint,
  useNow,
  usePolling,
  useTheme,
  walkLabel,
  walkMinutes,
  type Attraction,
  type Photo,
  usePrimaryActionClearance,
  aspect,
  PhotoCredit,
  PhotoViewer,
  photosFor,
  tagsOf,
  Page,
} from '@citypulse/shared';
import { TREND_TEXT, TrendChart } from './charts/TrendChart';
import { ConfidenceBar } from './home/CrowdPulseCard';
import { levelOf } from './map/SchematicMap';
import { ReportCrowd } from './ReportCrowd';

type Tab = 'Overview' | 'Crowd trend' | 'Nearby';
const TABS: Tab[] = ['Overview', 'Crowd trend', 'Nearby'];

/** Attraction detail: hero, facts, Current Crowd card, tabs. No ratings or reviews (D27). */
export function AttractionDetail({
  id,
  photos = [],
  onBack,
  onOpen,
}: {
  id: string;
  photos?: Photo[];
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const { isWide, isLaptop } = useBreakpoint();
  const actionClearance = usePrimaryActionClearance();
  const { colors } = useTheme();
  const places = usePolling((s) => api.attractions(s), 3000, []);
  const history = usePolling((s) => api.history(id, s), 10_000, [id]);
  const [tab, setTab] = useState<Tab>('Overview');
  const [viewer, setViewer] = useState<number | null>(null);
  useEffect(() => setRecentPlace(id), [id]); // Audio's first card: "the place you were looking at"

  if (places.status === 'loading') return <LoadingSkeleton blocks={[280, 200]} />;
  if (places.status === 'error')
    return <ErrorState title="Can't load this place" message="The CityPulse server didn't respond." onRetry={places.reload} />;
  const a = places.data.find((p) => p.id === id);
  if (!a) return <ErrorState title="Place not found" message="This attraction isn't in the CityPulse list." />;
  const gallery = photosFor(photos, a.id);
  const photo = gallery[0];

  const tabBody =
    tab === 'Overview' ? (
      <Overview a={a} />
    ) : tab === 'Crowd trend' ? (
      <TrendTab state={history} />
    ) : (
      <Nearby a={a} all={places.data} onOpen={onOpen} />
    );

  return (
    <Page gap={space[5]} clearance={actionClearance}>
      <Hero a={a} photo={photo} count={gallery.length} onOpenPhotos={() => setViewer(0)} onBack={onBack} height={isLaptop ? 320 : 260} />
      {gallery.length > 1 && <ThumbStrip photos={gallery} onOpen={setViewer} />}
      {viewer !== null && gallery.length > 0 && <PhotoViewer photos={gallery} start={viewer} name={a.name} onClose={() => setViewer(null)} />}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: space[5], alignItems: 'flex-start' }}>
        <View style={{ flex: isWide ? 7 : undefined, width: isWide ? undefined : '100%', gap: space[4], minWidth: 0 }}>
          <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: space[1], borderBottomWidth: 1, borderBottomColor: colors.glassBorder }}>
            {TABS.map((t) => (
              <TabButton key={t} label={t} active={t === tab} onPress={() => setTab(t)} />
            ))}
          </View>
          {tabBody}
        </View>
        <View style={{ flex: isWide ? 5 : undefined, width: isWide ? undefined : '100%', gap: space[5] }}>
          <CurrentCrowd a={a} stale={places.stale} />
          <ReportCrowd attractionId={a.id} placeName={a.name} />
        </View>
      </View>
    </Page>
  );
}

function Hero({ a, photo, count, onOpenPhotos, onBack, height }: { a: Attraction; photo?: Photo; count: number; onOpenPhotos: () => void; onBack: () => void; height: number }) {
  const { colors } = useTheme();
  const ink = palette.navy[950];
  const walk = walkLabel(walkMinutes(COMPOUND, a.location));
  return (
    <View style={{ height, borderRadius: radius['2xl'], overflow: 'hidden', borderWidth: 1, borderColor: colors.glassBorder }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {photo ? <CoverPhoto photo={photo} height="100%" /> : <Illustration category={a.category} height="100%" label={`Illustration for ${a.name}. No verified photo yet.`} />}
      </View>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none" aria-hidden>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="detail-scrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.3" stopColor={ink} stopOpacity="0.05" />
              <Stop offset="1" stopColor={ink} stopOpacity="0.9" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#detail-scrim)" />
        </Svg>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={onBack}
        style={{ position: 'absolute', top: space[4], left: space[4], minHeight: 44, paddingLeft: space[3], paddingRight: space[4], borderRadius: 22, flexDirection: 'row', gap: space[1.5], alignItems: 'center', justifyContent: 'center', backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassBorder }}
      >
        <ArrowLeft size={20} color={colors.text} aria-hidden />
        <Txt variant="bodyStrong">Back</Txt>
      </Pressable>
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: space[6], gap: space[2] }}>
        <Txt variant="display" color={palette.white} accessibilityRole="header" style={{ fontSize: 34, lineHeight: 40 }}>
          {a.name}
        </Txt>
        <Txt color={palette.slate[200]} style={{ textTransform: 'capitalize' }}>
          {a.category}
          {a.dayTrip ? ' · day trip' : ''}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4], marginTop: space[1] }}>
          <HeroFact icon={<Clock size={15} color={palette.cyan[300]} />} text="Opening hours not verified yet" />
          <HeroFact icon={<Footprints size={15} color={palette.cyan[300]} />} text={`${walk} from the Museum compound`} />
        </View>
      </View>
      {photo && (
        <View style={{ position: 'absolute', top: space[4], right: space[4], alignItems: 'flex-end', gap: space[2], maxWidth: '60%' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count > 1 ? `View all ${count} photos of ${a.name}` : `View photo of ${a.name} fullscreen`}
            onPress={onOpenPhotos}
            style={{ minHeight: 44, paddingHorizontal: space[3], borderRadius: 22, flexDirection: 'row', gap: space[1.5], alignItems: 'center', backgroundColor: 'rgba(7,14,32,0.7)' }}
          >
            <Expand size={16} color={palette.white} aria-hidden />
            <Txt variant="small" color={palette.white} style={{ fontWeight: '600' }}>
              {count > 1 ? `${count} photos` : 'View photo'}
            </Txt>
          </Pressable>
          <View style={{ backgroundColor: 'rgba(7,14,32,0.6)', borderRadius: 8, paddingHorizontal: space[2], paddingVertical: 2 }}>
            <PhotoCredit photo={photo} onDark small />
          </View>
        </View>
      )}
    </View>
  );
}

/** Thumbnails under the hero: each opens the fullscreen viewer at that photo. Fixed 4:3, lazy. */
function ThumbStrip({ photos, onOpen }: { photos: Photo[]; onOpen: (i: number) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Photos" contentContainerStyle={{ gap: space[2] }}>
      {photos.map((p, i) => (
        <Pressable
          key={p.pageUrl}
          accessibilityRole="button"
          accessibilityLabel={`Open photo ${i + 1} of ${photos.length}: ${p.alt}`}
          onPress={() => onOpen(i)}
          style={{ width: 120, aspectRatio: aspect.photo, borderRadius: radius.lg, overflow: 'hidden' }}
        >
          <CoverPhoto photo={p} height="100%" />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function HeroFact({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View aria-hidden>{icon}</View>
      <Txt variant="small" color={palette.slate[100]}>
        {text}
      </Txt>
    </View>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space[4], paddingVertical: space[3], borderBottomWidth: 2, borderBottomColor: active ? colors.accent : 'transparent', marginBottom: -1 }}
    >
      <Txt variant="bodyStrong" color={active ? colors.text : colors.textMuted}>
        {label}
      </Txt>
    </Pressable>
  );
}

function CurrentCrowd({ a, stale }: { a: Attraction; stale: boolean }) {
  const { colors, name } = useTheme();
  const now = useNow(1000);
  const level = levelOf(a);
  const s = crowdStyle(level);
  const pct = level ? (a.crowd.percent ?? 0) : null;
  return (
    <GlassCard style={{ gap: space[4] }}>
      <Txt variant="h3">Current Crowd</Txt>
      <View
        accessible
        accessibilityLabel={level ? `${s.word}, ${pct!.toFixed(1)} percent of capacity` : 'No recent crowd data'}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[4] }}
      >
        <RingGauge percent={pct} level={level} size={112} stroke={12}>
          {level ? (
            <Txt variant="h3">{`${pct!.toFixed(0)}%`}</Txt>
          ) : (
            <Txt variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              No recent{'\n'}data
            </Txt>
          )}
        </RingGauge>
        <View style={{ flex: 1, gap: space[1.5] }}>
          <Txt variant="h2" color={s.badge[name].text}>
            {s.word}
          </Txt>
          <CrowdBadge level={level} size="sm" />
          <Txt variant="small" tone={stale ? 'danger' : 'subtle'}>
            {level && a.crowd.updatedAt ? `${stale ? 'Last update' : 'Updated'} ${ago(a.crowd.updatedAt, now)}` : 'No scans in the last 45 min'}
          </Txt>
        </View>
      </View>
      {level && <ConfidenceBar value={a.crowd.confidence} />}
      {level && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Users size={15} color={colors.accent} aria-hidden />
          <Txt variant="small" tone="muted">
            Based on {a.crowd.occupancy ?? 0} recent entries · capacity {a.capacity}
            {a.capacityStatus === 'ILLUSTRATIVE' ? ' (illustrative)' : ''}
          </Txt>
        </View>
      )}
      <SimulatedChip freshness="From simulated gate scans" />
    </GlassCard>
  );
}

function Overview({ a }: { a: Attraction }) {
  const { colors } = useTheme();
  return (
    <GlassCard style={{ gap: space[3] }}>
      {tagsOf(a).length > 0 && (
        <View style={{ gap: space[1.5] }}>
          <View role="list" aria-label="Style and theme tags" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {tagsOf(a).map((t) => (
              <View key={t.label} role="listitem" style={{ paddingHorizontal: space[3], paddingVertical: space[1], borderRadius: 999, borderWidth: 1, borderColor: colors.borderStrong }}>
                <Txt variant="small">{t.label}</Txt>
              </View>
            ))}
          </View>
          <Txt variant="caption" tone="subtle">
            {`Tags from cited sources: ${[...new Set(tagsOf(a).map((t) => t.source))].join(', ')} (see Sources below)`}
          </Txt>
        </View>
      )}
      <Txt>{a.description}</Txt>
      <DirectionsButton name={a.name} />
      {a.descriptionStatus !== 'HUMAN_REVIEWED' && (
        <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
          <Info size={14} color={colors.textSubtle} aria-hidden />
          <Txt variant="small" tone="subtle">
            {a.descriptionStatus === 'PLACEHOLDER' ? 'Placeholder text: not yet written from sources.' : 'Draft from cited sources, not yet reviewed.'}
          </Txt>
        </View>
      )}
      <View style={{ gap: space[1.5], paddingTop: space[2], borderTopWidth: 1, borderTopColor: colors.glassBorder }}>
        <Row label="Category" value={a.category} />
        <Row label="Typical visit" value={`${a.dwellMinutes} min (estimate)`} />
        <Row label="Opening hours" value="Not verified yet: check the official site" />
        <Row label="Location" value={a.locationStatus === 'VERIFIED_APPROX' ? 'Checked on Wikipedia / OpenStreetMap' : 'Location not verified'} />
        <Row label="Sources" value={a.sources.length ? a.sources.join(', ') : 'None yet'} />
      </View>
    </GlassCard>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3] }}>
      <Txt variant="small" tone="subtle">
        {label}
      </Txt>
      <Txt variant="small" style={{ flexShrink: 1, textAlign: 'right', textTransform: label === 'Category' ? 'capitalize' : 'none' }}>
        {value}
      </Txt>
    </View>
  );
}

function TrendTab({ state }: { state: ReturnType<typeof usePolling<import('@citypulse/shared').CrowdHistory>> }) {
  const now = useNow(5000);
  if (state.status === 'loading') return <LoadingSkeleton blocks={[220]} />;
  if (state.status === 'error') return <ErrorState title="Can't load the trend" message="Crowd history is unavailable right now." onRetry={state.reload} />;
  const h = state.data;
  return (
    <GlassCard style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="h4">Last 60 minutes</Txt>
        <Txt variant="bodyStrong">
          {TREND_TEXT[h.trend]}
          {h.trendDeltaPts !== null ? ` (${h.trendDeltaPts > 0 ? '+' : ''}${h.trendDeltaPts} pts in 15 min)` : ''}
        </Txt>
      </View>
      <TrendChart samples={h.samples} now={now} />
      {h.simulated && <SimulatedChip freshness="Readings from simulated gate scans" />}
    </GlassCard>
  );
}

function Nearby({ a, all, onOpen }: { a: Attraction; all: Attraction[]; onOpen: (id: string) => void }) {
  const { colors } = useTheme();
  const near = all
    .filter((o) => o.id !== a.id)
    .map((o) => ({ o, km: haversineKm(a.location, o.location) }))
    .filter(({ km }) => km <= 5)
    .sort((x, y) => x.km - y.km);
  if (near.length === 0)
    return (
      <GlassCard>
        <Txt tone="muted">No other place within 5 km. Plan this one as a day trip.</Txt>
      </GlassCard>
    );
  return (
    <GlassCard padded={false}>
      {near.map(({ o, km }, i) => (
        <Pressable
          key={o.id}
          accessibilityRole="button"
          accessibilityLabel={`${o.name}, ${km.toFixed(1)} kilometres, ${crowdStyle(levelOf(o)).word}. Open.`}
          onPress={() => onOpen(o.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderTopWidth: i ? 1 : 0, borderTopColor: colors.glassBorder }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="bodyStrong">{o.name}</Txt>
            <Txt variant="small" tone="subtle">
              {km.toFixed(1)} km straight line · {walkLabel(walkMinutes(a.location, o.location))}
            </Txt>
          </View>
          <CrowdBadge level={levelOf(o)} size="sm" />
        </Pressable>
      ))}
    </GlassCard>
  );
}
