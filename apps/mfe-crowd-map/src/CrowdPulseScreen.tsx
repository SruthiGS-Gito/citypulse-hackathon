import { PlayCircle, TrendingDown, TrendingUp, Minus as Flat } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import {
  ago,
  api,
  Button,
  CrowdBadge,
  CrowdLegend,
  crowdStyle,
  Disclosure,
  ErrorState,
  GlassCard,
  InfoButton,
  istTime,
  LoadingSkeleton,
  Page,
  radius,
  RingGauge,
  Segmented,
  space,
  TimeSelector,
  Txt,
  useAttractionsAt,
  useBreakpoint,
  useNow,
  usePolling,
  useRequest,
  useTheme,
  walkLabel,
  walkMinutes,
  type CrowdHistory,
  type CrowdLevel,
  type TimeChoice,
} from '@citypulse/shared';
import { TREND_TEXT, TrendChart } from './charts/TrendChart';
import { findCandidates } from './home/QuieterNotice';
import { ReportCrowd } from './ReportCrowd';
import { pickFeatured } from './HomeScreen';
import { levelOf } from './map/SchematicMap';
import { shortName } from './map/schematic';

/**
 * CrowdPulse: one place at a glance. One equal-width place row, a large ring with one sentence,
 * the time control, and the big "How busy is it?" buttons. Numbers, trend and gate entries live
 * in "More details". With no live data we never say "we can't say": we show the usual pattern
 * from the forecast (if there is one) and a "Try demo data" button.
 */
export function CrowdPulseScreen({ initialId, onRunDemo }: { initialId?: string; onRunDemo?: () => Promise<unknown> }) {
  const { colors, name } = useTheme();
  const { isWide, isLaptop } = useBreakpoint();
  const now = useNow(1000);
  const [when, setWhen] = useState<TimeChoice>('now');
  const { places, timeline, timelineError } = useAttractionsAt(when);
  const [chosen, setChosen] = useState<string | undefined>(initialId);
  const featured = places.status === 'success' ? pickFeatured(places.data) : undefined;
  const id = chosen ?? featured?.id;
  const history = usePolling(id ? (s) => api.history(id, s) : null, 5000, [id]);
  const a = places.status === 'success' ? places.data.find((p) => p.id === id) : undefined;
  const level = a ? levelOf(a) : null;
  const pattern = useUsualPattern(when === 'now' && a && !level ? a.id : null);

  let content;
  if (places.status === 'loading') content = <LoadingSkeleton blocks={[48, 280, 120]} />;
  else if (places.status === 'error') content = <ErrorState title="Can't load CrowdPulse" message="The CityPulse server didn't respond." onRetry={places.reload} />;
  else if (!a) content = <ErrorState title="Nothing to show" message="No attraction selected." />;
  else {
    const s = crowdStyle(level);
    const pct = level ? (a.crowd.percent ?? 0) : null;
    const trend = when === 'now' && history.status === 'success' ? history.data.trend : null;
    const alt = level === 'amber' || level === 'red' ? findCandidates(places.data).find((c) => c.busy.id === a.id) : undefined;
    const altWalk = alt ? walkLabel(walkMinutes(a.location, alt.place.location)) : '';
    const sentence = level ? plainSentence(a.name, level, when, trend) : noDataSentence(a.name, when, pattern);

    const glance = (
      <View style={{ flexDirection: isLaptop ? 'row' : 'column', alignItems: 'center', gap: isLaptop ? space[8] : space[4], padding: space[6], borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
        <View accessible accessibilityLabel={level ? `${a.name}: ${s.word}` : `${a.name}: no live reading`}>
          <RingGauge percent={pct} level={level} size={isLaptop ? 220 : 188} stroke={18}>
            {level ? (
              <Txt variant="display" color={s.badge[name].text} style={{ fontSize: 28 }}>
                {s.word}
              </Txt>
            ) : (
              <Txt variant="h4" tone="muted" style={{ textAlign: 'center' }}>
                No live{'\n'}reading
              </Txt>
            )}
          </RingGauge>
        </View>
        <View style={{ flex: isLaptop ? 1 : undefined, gap: space[3], alignItems: isLaptop ? 'flex-start' : 'center', maxWidth: 560 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
            <Txt variant="small" tone="subtle">
              {level && a.crowd.updatedAt
                ? when === 'now'
                  ? `${places.stale ? 'Last update' : 'Updated'} ${ago(a.crowd.updatedAt, now)}`
                  : TIME_WORDS[when][0].toUpperCase() + TIME_WORDS[when].slice(1)
                : 'Right now'}
            </Txt>
            <InfoButton label="Where this comes from" align="left">
              <Txt variant="h4">Where this comes from</Txt>
              <Txt variant="small" tone="muted">
                Levels come from gate entries in the last 45 minutes. In this demo the entries come from a scan simulator,
                not real visitors.
              </Txt>
              {timeline && <Txt variant="small" tone="muted">{plainLabel(timeline.label)}: {timeline.why}</Txt>}
            </InfoButton>
          </View>
          <Txt variant="h2" accessibilityRole="header" aria-level={2} accessibilityLiveRegion="polite" aria-live="polite" style={{ textAlign: isLaptop ? 'left' : 'center' }}>
            {sentence}
          </Txt>
          {!level && when === 'now' && onRunDemo && <TryDemo run={onRunDemo} />}
          {alt ? (
            <View style={{ gap: space[2], alignItems: isLaptop ? 'flex-start' : 'center' }}>
              <Txt tone="muted" style={{ textAlign: isLaptop ? 'left' : 'center' }}>{`${alt.place.name} is quiet right now, ${altWalk.toLowerCase().replace('~', 'about ')} away.`}</Txt>
              <Button kind="neutral" label={`See ${shortName(alt.place.name)}`} onPress={() => setChosen(alt.place.id)} />
            </View>
          ) : null}
        </View>
      </View>
    );

    const details = (
      <View style={{ gap: space[4] }}>
        <View style={{ gap: space[2] }}>
          <Txt variant="bodyStrong">{level ? `About ${pct!.toFixed(0)}% of the usual capacity` : 'No gate entries in the last 45 minutes'}</Txt>
          {level && <SureBar value={a.crowd.confidence} />}
          <Txt variant="small" tone="subtle">
            Quiet below 60%, Busy from 60%, Packed from 85%. A level only changes after a clear move, so it doesn&apos;t flicker.
          </Txt>
          <CrowdLegend />
        </View>
        {isWide ? (
          <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'flex-start' }}>
            <View style={{ flex: 3 }}>
              <TrendCard state={history} />
            </View>
            <View style={{ flex: 2 }}>
              <EntriesCard state={history} />
            </View>
          </View>
        ) : (
          <>
            <TrendCard state={history} />
            <EntriesCard state={history} />
          </>
        )}
      </View>
    );

    content = (
      <>
        <Segmented
          label="Place"
          scroll
          segmentWidth={176}
          segments={places.data.filter((p) => !p.dayTrip).map((p) => ({ value: p.id, label: shortName(p.name), a11y: p.name }))}
          value={a.id}
          onChange={setChosen}
        />
        <TimeSelector value={when} onChange={setWhen} timeline={timeline} error={timelineError} />
        {glance}
        {when === 'now' && <ReportCrowd attractionId={a.id} placeName={shortName(a.name)} />}
        <Disclosure title="More details" hint="Share of capacity, trend and recent gate entries">
          {details}
        </Disclosure>
      </>
    );
  }

  return (
    <Page gap={space[6]}>
      <Txt variant="display" accessibilityRole="header" aria-level={1}>
        CrowdPulse
      </Txt>
      {content}
    </Page>
  );
}

/** BFF labels can say "simulated history"; visitors read "demo history" (DESIGN.md wording). */
export const plainLabel = (s: string) => s.replace(/simulated history/gi, 'demo history');

/**
 * The usual pattern for a place with no live reading: the first forecast hour (+1/+2/+3 h) that has
 * a level, from GET /api/v1/crowd/at. Null when there is no forecast.
 */
function useUsualPattern(id: string | null): { level: CrowdLevel; at: string } | null {
  const h1 = useRequest(id ? (s) => api.crowdAt('+1h', s) : null, [id]);
  const h2 = useRequest(id ? (s) => api.crowdAt('+2h', s) : null, [id]);
  const h3 = useRequest(id ? (s) => api.crowdAt('+3h', s) : null, [id]);
  if (!id) return null;
  for (const r of [h1, h2, h3]) {
    if (r.status !== 'success') continue;
    const p = r.data.places.find((x) => x.attractionId === id);
    if (p?.level) return { level: p.level, at: p.at ?? r.data.at };
  }
  return null;
}

function noDataSentence(place: string, when: TimeChoice, pattern: { level: CrowdLevel; at: string } | null): string {
  if (when !== 'now') return `No forecast for ${place} ${TIME_WORDS[when]} yet.`;
  if (pattern) {
    const how = pattern.level === 'green' ? 'quiet' : pattern.level === 'amber' ? 'busy' : 'packed';
    return `${place} is usually ${how} around ${istTime(pattern.at)}.`;
  }
  return `No live reading for ${place} right now.`;
}

function TryDemo({ run }: { run: () => Promise<unknown> }) {
  const { colors } = useTheme();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  return (
    <View style={{ gap: space[1] }}>
      <Button
        kind="neutral"
        label={state === 'busy' ? 'Starting…' : state === 'done' ? 'Demo data on its way' : 'Try demo data'}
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
  if (!level) return noDataSentence(place, when, null);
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

function EntriesCard({ state }: { state: HistoryState }) {
  const { colors } = useTheme();
  const now = useNow(1000);
  if (state.status !== 'success') return null;
  const e = state.data.entries;
  return (
    <GlassCard style={{ gap: space[2] }}>
      <Txt variant="h3">Recent entries</Txt>
      <Txt variant="small" tone="subtle">
        Gate entries in the last 45 minutes, newest first, with the crowd level right after each one.
      </Txt>
      {e.length === 0 ? (
        <Txt tone="muted">No entries in the last 45 minutes.</Txt>
      ) : (
        e.map((x, i) => (
          <View
            key={`${x.t}-${i}`}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space[2], borderTopWidth: i ? 1 : 0, borderTopColor: colors.glassBorder }}
          >
            <Txt>Entry {ago(x.t, now)}</Txt>
            <CrowdBadge level={x.level} size="sm" />
          </View>
        ))
      )}
    </GlassCard>
  );
}
