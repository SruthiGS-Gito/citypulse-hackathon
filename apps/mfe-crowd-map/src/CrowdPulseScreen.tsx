import { BarChart3, PlayCircle, TrendingDown, TrendingUp, Minus as Flat, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  ago,
  api,
  Button,
  CrowdBadge,
  CrowdLegend,
  crowdStyle,
  ErrorState,
  GlassCard,
  InfoButton,
  istTime,
  LoadingSkeleton,
  Page,
  radius,
  space,
  TimeSelector,
  Txt,
  useAttractionsAt,
  useBreakpoint,
  useNow,
  usePolling,
  useRequest,
  useTheme,
  type CrowdHistory,
  type CrowdLevel,
  type TimeChoice,
  PageHeader,
  Card,
  crowdRank,
  Grid,
  IconButton,
  PhotoFrame,
  photosFor,
  SectionTitle,
  type Attraction,
  type Photo,
} from '@citypulse/shared';
import { homeWord, queueLine } from './home/homePicks';
import { TREND_TEXT, TrendChart } from './charts/TrendChart';
import { findCandidates } from './home/QuieterNotice';
import { ReportCrowd } from './ReportCrowd';
import { pickFeatured } from './HomeScreen';
import { levelOf } from './map/SchematicMap';
import { shortName } from './map/schematic';

/**
 * CrowdPulse for a normal visitor: one big sentence for the selected place ("Quiet right now.
 * Good time to go.") with one status chip and one look-ahead line, then every place as a small
 * card (photo, name, one word, one colour). The chart, thresholds, counts and recent entries sit
 * behind one "Details" button. With no live data: the general tip and "See how it works".
 */
export function CrowdPulseScreen({ initialId, onRunDemo, photos = [] }: { initialId?: string; onRunDemo?: () => Promise<unknown>; photos?: Photo[] }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const now = useNow(1000);
  const [when, setWhen] = useState<TimeChoice>('now');
  const { places, timeline, timelineError } = useAttractionsAt(when);
  const [chosen, setChosen] = useState<string | undefined>(initialId);
  const [details, setDetails] = useState(false);
  const featured = places.status === 'success' ? pickFeatured(places.data) : undefined;
  const id = chosen ?? featured?.id;
  const history = usePolling(id ? (s) => api.history(id, s) : null, 5000, [id]);
  const a = places.status === 'success' ? places.data.find((p) => p.id === id) : undefined;
  const level = a ? levelOf(a) : null;
  const ahead = useAhead(when === 'now' && a ? a.id : null);

  let content;
  if (places.status === 'loading') content = <LoadingSkeleton blocks={[220, 48, 240]} />;
  else if (places.status === 'error') content = <ErrorState title="Can't load CrowdPulse" message="The CityPulse server didn't respond." onRetry={places.reload} />;
  else if (!a) content = <ErrorState title="Nothing to show" message="No place selected." />;
  else {
    const list = places.data.filter((p) => !p.dayTrip);
    const photo = photosFor(photos, a.id)[0];
    const line = level && when === 'now' ? aheadLine(level, ahead) : null;
    const alt = level === 'amber' || level === 'red' ? findCandidates(places.data).find((c) => c.busy.id === a.id) : undefined;

    const top = (
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <View style={{ flexDirection: isLaptop ? 'row' : 'column-reverse' }}>
          <View style={{ flex: 1, minWidth: 0, padding: space[6], gap: space[3], justifyContent: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
              <Txt variant="small" tone="muted" style={{ fontWeight: '600' }}>
                {a.name}
                {level && a.crowd.updatedAt && when === 'now' ? ` · updated ${ago(a.crowd.updatedAt, now)}` : ''}
              </Txt>
              <InfoButton label="Where this comes from" align="left">
                <Txt variant="h4">Where this comes from</Txt>
                <Txt variant="small" tone="muted">
                  Levels come from gate entries in the last 45 minutes. In this demo the entries come from a scan simulator, not real
                  visitors.
                </Txt>
                {timeline && (
                  <Txt variant="small" tone="muted">
                    {plainLabel(timeline.label)}: {timeline.why}
                  </Txt>
                )}
              </InfoButton>
            </View>
            <Txt variant="display" accessibilityRole="header" aria-level={2} accessibilityLiveRegion="polite" aria-live="polite">
              {headline(level, when)}
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
              <CrowdBadge level={level} word={homeWord(level)} />
              {line && <Txt tone="muted">{line}</Txt>}
              {!level && when === 'now' && <Txt tone="muted">General tip, not live data.</Txt>}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3], marginTop: space[2] }}>
              {!level && when === 'now' && onRunDemo && <RunDemo run={onRunDemo} label="See how it works" />}
              {alt && <Button kind="neutral" label={`Try ${shortName(alt.place.name)}, quiet now`} onPress={() => setChosen(alt.place.id)} />}
              <Button kind="neutral" label={details ? 'Hide details' : 'Details'} icon={<BarChart3 size={16} color={colors.text} aria-hidden />} onPress={() => setDetails((d) => !d)} />
            </View>
          </View>
          <View style={{ width: isLaptop ? '38%' : '100%', maxWidth: isLaptop ? 460 : undefined }}>
            <PhotoFrame photo={photo} category={a.category} name={a.name} ratio={isLaptop ? 'photo' : 'wide'} fill={isLaptop} />
          </View>
        </View>
      </Card>
    );

    content = (
      <>
        {top}
        {details && (
          <DetailsPanel
            place={a}
            level={level}
            history={history}
            onClose={() => setDetails(false)}
            onRunDemo={onRunDemo}
          />
        )}
        <TimeSelector value={when} onChange={setWhen} timeline={timeline} error={timelineError} />
        <View style={{ gap: space[3] }}>
          <SectionTitle>Every place</SectionTitle>
          <Grid min={280}>
            {list.map((p) => (
              <PlaceChip key={p.id} a={p} photo={photosFor(photos, p.id)[0]} selected={p.id === a.id} onPress={() => setChosen(p.id)} />
            ))}
          </Grid>
        </View>
        {when === 'now' && <ReportCrowd attractionId={a.id} placeName={shortName(a.name)} />}
      </>
    );
  }

  return (
    <Page>
      <PageHeader title="CrowdPulse" subtitle="How busy each place is, now and later today" />
      {content}
    </Page>
  );
}

/** The big sentence. Words only; numbers live in Details. */
export function headline(level: CrowdLevel | null, when: TimeChoice): string {
  if (!level) return when === 'now' ? queueLine(null) + '.' : `No forecast ${TIME_WORDS[when]} yet.`;
  const word = level === 'green' ? 'Quiet' : level === 'amber' ? 'Busy' : 'Packed';
  if (when === 'now') return level === 'green' ? 'Quiet right now. Good time to go.' : level === 'amber' ? 'Busy right now.' : 'Packed right now. Try later.';
  if (when === 'earlier') return `${word} at its busiest hour earlier today.`;
  return `Likely ${word.toLowerCase()} ${TIME_WORDS[when]}.`;
}

/** "4 PM" in IST. */
export function hourWord(at: string | number): string {
  const h = Number(istTime(at).slice(0, 2));
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
}

/** One look-ahead line from the +1/+2/+3 h forecast: the first hour the level changes. */
export function aheadLine(level: CrowdLevel, ahead: { level: CrowdLevel | null; at: string }[]): string | null {
  const known = ahead.filter((x): x is { level: CrowdLevel; at: string } => !!x.level);
  if (!known.length) return null;
  const change = known.find((x) => crowdRank[x.level] !== crowdRank[level]);
  if (!change) return `Likely to stay ${homeWord(level).toLowerCase()} for the next ${known.length === 1 ? 'hour' : `${known.length} hours`}`;
  return `${crowdRank[change.level] > crowdRank[level] ? 'Busier' : 'Quieter'} after ${hourWord(change.at)}`;
}

/** Forecast levels for one place at +1, +2 and +3 h (GET /api/v1/crowd/at). */
function useAhead(id: string | null): { level: CrowdLevel | null; at: string }[] {
  const h1 = useRequest(id ? (s) => api.crowdAt('+1h', s) : null, [id]);
  const h2 = useRequest(id ? (s) => api.crowdAt('+2h', s) : null, [id]);
  const h3 = useRequest(id ? (s) => api.crowdAt('+3h', s) : null, [id]);
  if (!id) return [];
  const out: { level: CrowdLevel | null; at: string }[] = [];
  for (const r of [h1, h2, h3]) {
    if (r.status !== 'success') continue;
    const p = r.data.places.find((x) => x.attractionId === id);
    out.push({ level: p?.level ?? null, at: p?.at ?? r.data.at });
  }
  return out;
}

/** A small place card: photo, name, one status word in its colour. Selecting shows it on top. */
function PlaceChip({ a, photo, selected, onPress }: { a: Attraction; photo?: Photo; selected: boolean; onPress: () => void }) {
  const { colors, name } = useTheme();
  const level = levelOf(a);
  const s = crowdStyle(level);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${a.name}: ${homeWord(level)}`}
      onPress={onPress}
      style={(st) => ({
        borderRadius: radius.card,
        overflow: 'hidden',
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: (st as { hovered?: boolean }).hovered ? colors.surfaceMuted : colors.surface,
      })}
    >
      <PhotoFrame photo={photo} category={a.category} name={a.name} ratio="wide" />
      <View style={{ padding: space[3], gap: space[1] }}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {a.name}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: level ? s.badge[name].text : colors.textSubtle }} />
          <Txt variant="small" color={level ? s.badge[name].text : colors.textMuted} style={{ fontWeight: '600' }}>
            {homeWord(level)}
          </Txt>
        </View>
      </View>
    </Pressable>
  );
}

/** Everything a visitor doesn't need at a glance: share of capacity, rules, trend, recent entries. */
function DetailsPanel({
  place,
  level,
  history,
  onClose,
  onRunDemo,
}: {
  place: Attraction;
  level: CrowdLevel | null;
  history: HistoryState;
  onClose: () => void;
  onRunDemo?: () => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const { isWide } = useBreakpoint();
  const pct = level ? (place.crowd.percent ?? 0) : null;
  return (
    <Card style={{ gap: space[4] }} nativeID="crowd-details">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
        <Txt variant="h3" accessibilityRole="header" aria-level={2}>
          Details: {place.name}
        </Txt>
        <IconButton label="Close details" onPress={onClose}>
          <X size={20} color={colors.text} aria-hidden />
        </IconButton>
      </View>
      <View style={{ gap: space[2] }}>
        <Txt variant="bodyStrong">{pct !== null ? `About ${pct.toFixed(0)}% of the usual capacity` : 'No live reading right now'}</Txt>
        {level && <SureBar value={place.crowd.confidence} />}
        <Txt variant="small" tone="subtle">
          Quiet below 60%, Busy from 60%, Packed from 85%. A level only changes after a clear move, so it doesn&apos;t flicker.
        </Txt>
        <CrowdLegend />
      </View>
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: space[4], alignItems: isWide ? 'flex-start' : 'stretch' }}>
        <View style={{ flex: isWide ? 3 : undefined }}>
          <TrendCard state={history} />
        </View>
        <View style={{ flex: isWide ? 2 : undefined }}>
          <EntriesCard state={history} place={shortName(place.name)} onRunDemo={onRunDemo} />
        </View>
      </View>
    </Card>
  );
}

/** BFF labels can say "simulated history"; visitors read "demo history" (DESIGN.md wording). */
export const plainLabel = (s: string) => s.replace(/simulated history/gi, 'demo history');

function RunDemo({ run, label }: { run: () => Promise<unknown>; label: string }) {
  const { colors } = useTheme();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  return (
    <View style={{ gap: space[1] }}>
      <Button
        kind="primary"
        label={state === 'busy' ? 'Starting…' : state === 'done' ? 'Demo data on its way' : label}
        icon={<PlayCircle size={16} color={colors.text} aria-hidden />}
        disabled={state === 'busy' || state === 'done'}
        onPress={async () => {
          setState('busy');
          try {
            await run();
            setState('done');
          } catch {
            setState('error');
          }
        }}
      />
      {state === 'error' && (
        <Txt variant="small" tone="danger" accessibilityRole="alert">
          Couldn&apos;t start the demo. Is the server running?
        </Txt>
      )}
    </View>
  );
}

/** "How sure we are": the reading's confidence, in plain words. */
function SureBar({ value }: { value: 'high' | 'medium' | 'low' | null }) {
  const { colors } = useTheme();
  const w = value === 'high' ? 1 : value === 'medium' ? 0.6 : value === 'low' ? 0.3 : 0;
  return (
    <View style={{ gap: space[1], maxWidth: 360 }} accessible accessibilityLabel={`How sure we are: ${value ?? 'unknown'}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="small" tone="subtle">
          How sure we are
        </Txt>
        <Txt variant="small" style={{ textTransform: 'capitalize' }}>
          {value ?? '—'}
        </Txt>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${w * 100}%`, backgroundColor: colors.accent }} />
      </View>
    </View>
  );
}

const TIME_WORDS: Record<TimeChoice, string> = {
  now: 'right now',
  '+1h': 'in about an hour',
  '+2h': 'in about two hours',
  '+3h': 'in about three hours',
  earlier: 'its busiest hour earlier today',
};

/** The one plain sentence at the top. Words only; numbers live in Analyst details. */
export function plainSentence(place: string, level: CrowdLevel | null, when: TimeChoice, trend: CrowdHistory['trend'] | null): string {
  if (!level) return when === 'now' ? `No live reading for ${place} right now.` : `No forecast for ${place} ${TIME_WORDS[when]} yet.`;
  const how = level === 'green' ? 'quiet' : level === 'amber' ? 'busy' : 'packed';
  const verb = when === 'now' ? 'is' : when === 'earlier' ? 'was' : 'is likely to be';
  const tail = when === 'earlier' ? ' at its busiest hour earlier today' : ` ${TIME_WORDS[when]}`;
  let out = `${place} ${verb} ${how}${tail}.`;
  if (when === 'now' && level === 'green') out += ' A good time to go.';
  if (trend === 'increasing') out += ' It is getting busier.';
  else if (trend === 'decreasing') out += ' It is getting quieter.';
  else if (trend === 'steady') out += ' It has been steady for 15 minutes.';
  return out;
}

type HistoryState = ReturnType<typeof usePolling<CrowdHistory>>;

function TrendCard({ state }: { state: HistoryState }) {
  const { colors } = useTheme();
  const now = useNow(5000);
  if (state.status === 'loading') return <LoadingSkeleton blocks={[260]} />;
  if (state.status === 'error') return <ErrorState title="Can't load the trend" message="Crowd history is unavailable." onRetry={state.reload} />;
  const h = state.data;
  const Icon = h.trend === 'increasing' ? TrendingUp : h.trend === 'decreasing' ? TrendingDown : Flat;
  return (
    <GlassCard style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space[2] }}>
        <Txt variant="h3">Crowd trend</Txt>
        <View accessible accessibilityLabel={`Trend: ${TREND_TEXT[h.trend]}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space[1.5] }}>
          <Icon size={18} color={colors.accent} aria-hidden />
          <Txt variant="bodyStrong">{TREND_TEXT[h.trend]}</Txt>
          {h.trendDeltaPts !== null && (
            <Txt variant="small" tone="subtle">
              ({h.trendDeltaPts > 0 ? '+' : ''}
              {h.trendDeltaPts} pts vs 15 min ago)
            </Txt>
          )}
        </View>
      </View>
      <TrendChart samples={h.samples} now={now} height={220} />
      <Txt variant="caption" tone="subtle">
        One reading per change, or one a minute when steady. "Getting busier" means up 5 points or more in 15 minutes.
      </Txt>
    </GlassCard>
  );
}

function EntriesCard({ state, place, onRunDemo }: { state: HistoryState; place: string; onRunDemo?: () => Promise<unknown> }) {
  const { colors } = useTheme();
  if (state.status !== 'success') return null;
  const e = state.data.entries;
  return (
    <GlassCard style={{ gap: space[2] }}>
      <Txt variant="h3">Recent entries</Txt>
      {e.length === 0 ? (
        onRunDemo ? (
          <View style={{ alignItems: 'flex-start' }}>
            <RunDemo run={onRunDemo} label="Run demo scenario" />
          </View>
        ) : (
          <Txt tone="muted">None in the last 45 minutes.</Txt>
        )
      ) : (
        e.map((x, i) => (
          <View
            key={`${x.t}-${i}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 40, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}
          >
            <Txt variant="bodyStrong" style={{ width: 56 }}>
              {istTime(x.t)}
            </Txt>
            <Txt style={{ flex: 1 }} numberOfLines={1}>
              {place}
            </Txt>
            <Txt variant="small" tone="muted">
              Admitted
            </Txt>
          </View>
        ))
      )}
    </GlassCard>
  );
}
