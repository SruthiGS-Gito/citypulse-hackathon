import { Footprints, PlayCircle, Ticket } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import {
  Button,
  COMPOUND,
  CoverPhoto,
  CrowdBadge,
  DirectionsButton,
  GlassCard,
  Illustration,
  space,
  Txt,
  useBreakpoint,
  useTheme,
  walkLabel,
  walkMinutes,
  type Attraction,
  type Photo,
} from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';
import { homeWord, queueLine } from './homePicks';

/**
 * The one big "Best right now" card. On laptop it carries the primary button; on phone the
 * same action floats at the bottom of the screen (thumb reach), so the card has none.
 */
export function BestNowCard({
  a,
  photo,
  skip,
  noData,
  onOpen,
  onGetEntry,
  onRunDemo,
}: {
  a: Attraction;
  photo?: Photo;
  skip?: Attraction;
  noData: boolean;
  onOpen: (id: string) => void;
  onGetEntry: (id: string) => void;
  /** runs the existing simulated demo scenario; absent when the shell has no demo key */
  onRunDemo?: () => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const level = levelOf(a);
  const walk = walkLabel(walkMinutes(COMPOUND, a.location));
  // fixed ratio: 4:3 beside the text on a laptop, 16:9 above it on a phone
  const image = photo ? (
    <CoverPhoto photo={photo} height="100%" />
  ) : (
    <Illustration category={a.category} height="100%" label={`Illustration for ${a.name}. No verified photo yet.`} />
  );

  return (
    <View style={{ gap: space[2] }}>
      <GlassCard padded={false} style={{ overflow: 'hidden', flexDirection: isLaptop ? 'row' : 'column' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${a.name} details`}
          onPress={() => onOpen(a.id)}
          style={{ flex: isLaptop ? 5 : undefined, alignSelf: isLaptop ? 'center' : 'stretch', aspectRatio: isLaptop ? 4 / 3 : 16 / 9 }}
        >
          {image}
        </Pressable>
        <View style={{ flex: isLaptop ? 6 : undefined, padding: space[5], gap: space[3], justifyContent: 'center' }}>
          <Txt variant="eyebrow" color={colors.accent}>
            {noData ? 'A good place to start' : 'Best right now'}
          </Txt>
          <Txt variant="display" numberOfLines={2}>
            {a.name}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
            <CrowdBadge level={level} word={homeWord(level)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Footprints size={16} color={colors.textMuted} aria-hidden />
              <Txt tone="muted">{walk}</Txt>
            </View>
          </View>
          <Txt variant="bodyStrong">{queueLine(level)}</Txt>
          {noData && (
            <Txt variant="small" tone="subtle">
              General tip, not live data. No gate scans in the last 45 minutes.
            </Txt>
          )}
          {noData && onRunDemo && <DemoLink run={onRunDemo} />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], marginTop: space[1] }}>
            {isLaptop && <Button kind="cta" label="Get timed entry" icon={<Ticket size={18} color={colors.onCta} />} onPress={() => onGetEntry(a.id)} />}
            <DirectionsButton name={a.name} />
          </View>
        </View>
      </GlassCard>
      {skip && <SkipLine skip={skip} onOpen={onOpen} />}
    </View>
  );
}

function SkipLine({ skip, onOpen }: { skip: Attraction; onOpen: (id: string) => void }) {
  const level = levelOf(skip);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Skip for now: ${skip.name}, ${homeWord(level)}. Open details.`}
      onPress={() => onOpen(skip.id)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2], minHeight: 44, paddingHorizontal: space[1] }}
    >
      <Txt tone="muted">Skip for now:</Txt>
      <Txt variant="bodyStrong">{skip.name}</Txt>
      <CrowdBadge level={level} size="sm" word={homeWord(level)} />
    </Pressable>
  );
}

function DemoLink({ run }: { run: () => Promise<unknown> }) {
  const { colors } = useTheme();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const go = async () => {
    setState('busy');
    try {
      await run();
      setState('done');
    } catch {
      setState('error');
    }
  };
  const text: Record<typeof state, ReactNode> = {
    idle: 'See how it works (simulated demo)',
    busy: 'Starting the simulated demo…',
    done: 'Simulated demo started: levels appear in a few seconds',
    error: "Couldn't start the demo. Is the BFF running?",
  };
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="See how it works: runs a simulated demo with made-up gate scans"
      accessibilityState={{ busy: state === 'busy', disabled: state === 'busy' || state === 'done' }}
      disabled={state === 'busy' || state === 'done'}
      onPress={go}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 44, alignSelf: 'flex-start' }}
    >
      <PlayCircle size={18} color={state === 'error' ? colors.danger : colors.accent} aria-hidden />
      <Txt variant="bodyStrong" color={state === 'error' ? colors.danger : colors.accent} accessibilityLiveRegion="polite">
        {text[state]}
      </Txt>
    </Pressable>
  );
}
