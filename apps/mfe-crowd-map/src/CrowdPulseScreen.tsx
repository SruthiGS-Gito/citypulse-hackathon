import { Activity, TrendingDown, TrendingUp, Minus as Flat } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  ago,
  api,
  Chip,
  CrowdBadge,
  CrowdLegend,
  crowdStyle,
  ErrorState,
  GlassCard,
  liveOf,
  LiveChip,
  LoadingSkeleton,
  RingGauge,
  SimulatedChip,
  space,
  Txt,
  useBreakpoint,
  useNow,
  usePolling,
  useTheme,
  type CrowdHistory,
  TimeSelector,
  useAttractionsAt,
  type TimeChoice,
  type CrowdLevel,
  Button,
  Disclosure,
  walkLabel,
  walkMinutes,
} from '@citypulse/shared';
import { TREND_TEXT, TrendChart } from './charts/TrendChart';
import { ConfidenceBar } from './home/CrowdPulseCard';
import { findCandidates } from './home/QuieterNotice';
import { ReportCrowd } from './ReportCrowd';
import { pickFeatured } from './HomeScreen';
import { levelOf } from './map/SchematicMap';
import { shortName } from './map/schematic';

/** CrowdPulse: one place in depth. Every number is a stored or live value from the BFF. */
export function CrowdPulseScreen({ initialId }: { initialId?: string }) {
  const { colors, name } = useTheme();
  const { isWide, isLaptop } = useBreakpoint();
  const now = useNow(1000);
  const [when, setWhen] = useState<TimeChoice>('now');
  const { places, timeline, timelineError } = useAttractionsAt(when);
  const [chosen, setChosen] = useState<string | undefined>(initialId);
  const featured = places.status === 'success' ? pickFeatured(places.data) : undefined;
  const id = chosen ?? featured?.id;
  const history = usePolling(id ? (s) => api.history(id, s) : null, 5000, [id]);

  if (places.status === 'loading') return <LoadingSkeleton blocks={[64, 160, 120]} />;
  if (places.status === 'error') return <ErrorState title="Can't load CrowdPulse" message="The CityPulse server didn't respond." onRetry={places.reload} />;
  const a = places.data.find((p) => p.id === id);
  if (!a) return <ErrorState title="Nothing to show" message="No attraction selected." />;

  const level = levelOf(a);
  const s = crowdStyle(level);
  const pct = level ? (a.crowd.percent ?? 0) : null;
  const trend = when === 'now' && history.status === 'success' ? history.data.trend : null;
  const alt = level === 'amber' || level === 'red' ? findCandidates(places.data).find((c) => c.busy.id === a.id) : undefined;
  const altWalk = alt ? walkLabel(walkMinutes(a.location, alt.place.location)) : '';
  const sentence = plainSentence(a.name, level, when, trend);

  const summary = (
    <GlassCard style={{ gap: space[4] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
        <CrowdBadge level={level} />
        {level && a.crowd.updatedAt ? (
          <Txt variant="small" tone="subtle">
            {`${when === 'now' ? (places.stale ? 'Last update' : 'Updated') : 'For'} ${when === 'now' ? ago(a.crowd.updatedAt, now) : TIME_WORDS[when]}`}
          </Txt>
        ) : null}
      </View>
      <Txt variant="h2" accessibilityRole="header" accessibilityLiveRegion="polite" aria-live="polite">
        {sentence}
      </Txt>
      {alt ? (
        <View style={{ gap: space[2] }}>
          <Txt>{`${alt.place.name} is quiet right now, ${altWalk.toLowerCase().replace('~', 'about ')} away.`}</Txt>
          <Button kind="neutral" label={`See ${shortName(alt.place.name)}`} onPress={() => setChosen(alt.place.id)} style={{ alignSelf: 'flex-start' }} />
        </View>
      ) : null}
      <SimulatedChip freshness={when === 'now' ? 'From simulated gate scans' : 'Simulated history'} />
    </GlassCard>
  );

  const gauge = (
    <GlassCard style={{ gap: space[5], alignItems: 'center' }}>
      <View
        accessible
        accessibilityLabel={level ? `${a.name}: ${s.word}, ${pct!.toFixed(1)} percent of capacity` : `${a.name}: no recent data`}
        style={{ alignItems: 'center', gap: space[3] }}
      >
        <RingGauge percent={pct} level={level} size={isLaptop ? 200 : 168} stroke={16}>
          {level ? (
            <>
              <Txt variant="display" style={{ fontSize: 44, lineHeight: 50 }}>{`${pct!.toFixed(0)}%`}</Txt>
              <Txt variant="bodyStrong" color={s.badge[name].text}>
                {s.word}
              </Txt>
            </>
          ) : (
            <Txt tone="muted" style={{ textAlign: 'center' }}>
              No recent{'\n'}data
            </Txt>
          )}
        </RingGauge>
        <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
          {level ? 'Share of the illustrative capacity, from gate entries in the last 45 minutes' : 'No scans in the last 45 minutes'}
        </Txt>
      </View>
      {level && (
        <View style={{ alignSelf: 'stretch' }}>
          <ConfidenceBar value={a.crowd.confidence} />
        </View>
      )}
      <View style={{ alignSelf: 'stretch', gap: space[2] }}>
        <Txt variant="caption" tone="subtle">
          Levels: Low below 60 %, Moderate from 60 %, High from 85 % (with hysteresis)
        </Txt>
        <CrowdLegend />
      </View>
    </GlassCard>
  );

  const trendCard = <TrendCard state={history} />;
  const entries = <EntriesCard state={history} />;

  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[12], gap: space[5] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexShrink: 1 }}>
          <Activity size={34} color={colors.accent} aria-hidden />
          <View style={{ flexShrink: 1 }}>
            <Txt variant="display" accessibilityRole="header">
              CrowdPulse
            </Txt>
            <Txt tone="muted">How busy is it, in one sentence</Txt>
          </View>
        </View>
        <LiveChip live={liveOf(places)} />
      </View>
      <View style={{ gap: space[2] }}>
        <Txt variant="small" tone="subtle" nativeID="cp-place-label">
          Place
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }} accessibilityLabelledBy="cp-place-label">
          {places.data
            .filter((p) => !p.dayTrip)
            .map((p) => (
              <Chip key={p.id} label={shortName(p.name)} selected={p.id === a.id} onPress={() => setChosen(p.id)} />
            ))}
        </ScrollView>
      </View>
      <TimeSelector value={when} onChange={setWhen} timeline={timeline} error={timelineError} />
      {summary}
      {when === 'now' && <ReportCrowd attractionId={a.id} placeName={shortName(a.name)} />}
      <Disclosure title="Analyst details" hint="Percent, confidence, trend chart and recent gate entries">
        {isWide ? (
          <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
            <View style={{ flex: 4 }}>{gauge}</View>
            <View style={{ flex: 7, gap: space[5] }}>
              {trendCard}
              {entries}
            </View>
          </View>
        ) : (
          <View style={{ gap: space[5] }}>
            {gauge}
            {trendCard}
            {entries}
          </View>
        )}
      </Disclosure>
    </ScrollView>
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
  if (!level) {
    return when === 'now'
      ? `We can't say how busy ${place} is: no gate scans in the last 45 minutes.`
      : `There isn't enough data to say how busy ${place} will be ${TIME_WORDS[when]}.`;
  }
  const how = level === 'green' ? 'quiet' : level === 'amber' ? 'fairly busy' : 'very busy';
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
        Stored readings from the occupancy worker (one per change, or one a minute when steady). Trend: ±5 points over 15 min.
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
      {state.data.simulated && <SimulatedChip freshness="Entries from simulated gate scans" />}
    </GlassCard>
  );
}
