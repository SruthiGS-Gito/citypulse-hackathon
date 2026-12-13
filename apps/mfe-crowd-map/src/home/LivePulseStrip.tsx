import { View } from 'react-native';
import { ago, CrowdDot, crowdStyle, GlassCard, RingGauge, space, Txt, useNow, useTheme, type Attraction, type CrowdLevel } from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';

/** Phone: "Live City Pulse": how many places are Low / Moderate / High right now (counts, not guesses). */
export function LivePulseStrip({ items, fetchedAt }: { items: Attraction[]; fetchedAt?: number }) {
  const now = useNow(1000);
  const { name } = useTheme();
  const places = items.filter((a) => !a.dayTrip);
  const count = (l: CrowdLevel) => places.filter((a) => levelOf(a) === l).length;
  const unknown = places.filter((a) => levelOf(a) === null).length;
  return (
    <GlassCard style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="h4">Live City Pulse</Txt>
        {fetchedAt && (
          <Txt variant="small" tone="subtle">
            Updated {ago(fetchedAt, now)}
          </Txt>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {(['green', 'amber', 'red'] as const).map((l) => {
          const n = count(l);
          const c = crowdStyle(l);
          return (
            <View key={l} accessible accessibilityLabel={`${n} of ${places.length} places ${c.short}`} style={{ alignItems: 'center', gap: space[1.5] }}>
              <RingGauge percent={places.length ? (n / places.length) * 100 : 0} level={l} size={64} stroke={7}>
                <Txt variant="h4">{n}</Txt>
              </RingGauge>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <CrowdDot level={l} size={14} />
                <Txt variant="small" color={c.badge[name].text} style={{ fontWeight: '600' }}>
                  {c.short}
                </Txt>
              </View>
            </View>
          );
        })}
      </View>
      <Txt variant="caption" tone="subtle">
        Places at each level, out of {places.length}. {unknown} with no recent data. Simulated data.
      </Txt>
    </GlassCard>
  );
}
