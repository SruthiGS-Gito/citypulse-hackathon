import { useState } from 'react';
import { QrCode, Ticket } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  crowdRank,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryAction,
  SimulatedChip,
  space,
  toKmFromCompound,
  Txt,
  useBreakpoint,
  usePrimaryActionClearance,
  useTheme,
  type Attraction,
  type Photo,
  TimeSelector,
  useAttractionsAt,
  type TimeChoice,
} from '@citypulse/shared';
import { BestNowCard } from './home/BestNowCard';
import { greeting, homePicks } from './home/homePicks';
import { HomeTiles, type TileActions } from './home/HomeTiles';
import { MapPreview } from './home/MapPreview';
import { PhotoCredits } from './home/PhotoCredits';
import { PlaceRow } from './home/PlaceRow';
import { BrowseByStyle } from './home/BrowseByStyle';
import { QuieterNotice, useQuieterSlot } from './home/QuieterNotice';
import { levelOf } from './map/SchematicMap';

export interface HomeScreenProps extends TileActions {
  onOpenAttraction: (id: string) => void;
  /** Bundled, credited photos supplied by the shell (MFEs don't own assets). */
  photos?: Photo[];
  /** "Get timed entry" for a place (the shell opens the pass screen for it). */
  onGetEntry: (attractionId: string) => void;
  /** Runs the existing simulated demo scenario. Present only when the shell has a demo gate key. */
  onRunDemo?: () => Promise<unknown>;
  /** The visitor's next booked pass, if any: one tap to its QR. */
  nextPass?: { label: string; onShow: () => void };
}

const busy = (a: Attraction) => {
  const l = levelOf(a);
  return l ? crowdRank[l] : 0;
};

/** Busiest first; ties (e.g. no data anywhere) favour places nearest the Museum compound. */
export const byBusiest = (a: Attraction, b: Attraction) =>
  busy(b) - busy(a) || (b.ratio ?? 0) - (a.ratio ?? 0) || toKmFromCompound(a.location) - toKmFromCompound(b.location);

/** Busiest city attraction right now (day-trip items excluded). */
export function pickFeatured(items: Attraction[]): Attraction | undefined {
  return [...items].filter((a) => !a.dayTrip).sort(byBusiest)[0];
}

/** Callout order: the place the user tapped, the busiest, the quieter suggestion, then the next busiest. */
export function pickHighlights(items: Attraction[], ids: (string | undefined)[]): string[] {
  const rest = [...items].filter((a) => !a.dayTrip).sort(byBusiest).map((a) => a.id);
  return [...new Set([...ids.filter((x): x is string => !!x), ...rest])].slice(0, 3);
}

/** Same photo all day, a different one tomorrow. */
export function photoOfDay(photos: Photo[], now = Date.now()): Photo | undefined {
  return photos.length ? photos[Math.floor(now / 86_400_000) % photos.length] : undefined;
}

export function HomeScreen({ onOpenAttraction, onGetEntry, onRunDemo, nextPass, photos = [], ...tiles }: HomeScreenProps) {
  const { colors } = useTheme();
  const { isWide, isLaptop } = useBreakpoint();
  const actionClearance = usePrimaryActionClearance();
  const [when, setWhen] = useState<TimeChoice>('now');
  const [styleTag, setStyleTag] = useState<string | null>(null);
  const { places: attractions, timeline, timelineError } = useAttractionsAt(when);
  // first photo of each place is its cover
  const photoById = Object.fromEntries([...photos].reverse().map((p) => [p.attractionId, p]));
  const picks = attractions.status === 'success' ? homePicks(attractions.data, photoById) : undefined;
  // the quieter-slot notice is about right now, so it only uses live data
  const quieter = useQuieterSlot(when === 'now' && attractions.status === 'success' ? attractions.data : undefined);
  const best = picks?.best;

  let body: ReactNode;
  if (attractions.status === 'loading') {
    body = <LoadingSkeleton blocks={[260, 200]} />;
  } else if (attractions.status === 'error') {
    body = (
      <ErrorState
        title="Can't load places right now"
        message="The CityPulse server didn't respond. Check that the BFF is running, then try again."
        onRetry={attractions.reload}
      />
    );
  } else if (!picks || !best) {
    body = <EmptyState title="No places to suggest" message="No attraction within a 5 km walk was returned." />;
  } else {
    const card = (
      <BestNowCard
        a={best}
        photo={photoById[best.id]}
        skip={picks.skip}
        noData={picks.noData}
        onOpen={onOpenAttraction}
        onGetEntry={onGetEntry}
        onRunDemo={onRunDemo}
      />
    );
    const mapItems = [best, ...(picks.skip ? [picks.skip] : []), ...picks.more];
    const map = (
      <MapPreview items={mapItems} noData={picks.noData} onOpen={onOpenAttraction} onOpenMap={tiles.onOpenExplore} height={isWide ? 226 : 210} />
    );
    body = (
      <View style={{ gap: space[5] }}>
        {isWide ? (
          <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
            <View style={{ flex: 8, minWidth: 0 }}>{card}</View>
            <View style={{ flex: 4, minWidth: 0 }}>{map}</View>
          </View>
        ) : (
          card
        )}
        {quieter && <QuieterNotice slot={quieter} onOpen={onOpenAttraction} />}
        <PlaceRow items={picks.more} photos={photos} onOpen={onOpenAttraction} scroll={!isWide} showStatus={!picks.noData} />
        {!isWide && map}
        <BrowseByStyle
          items={attractions.data}
          photos={photos}
          selected={styleTag}
          onSelect={setStyleTag}
          onOpen={onOpenAttraction}
          scroll={!isWide}
          showStatus={!picks.noData}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: actionClearance, gap: space[5] }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: space[3] }}>
          <View style={{ gap: space[1], flexShrink: 1 }}>
            <Txt variant="h4" tone="muted">
              {greeting()}
            </Txt>
            <Txt variant="display" accessibilityRole="header">
              Where should we go right now?
            </Txt>
          </View>
          {nextPass && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Show my QR: ${nextPass.label}`}
              onPress={nextPass.onShow}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 44, paddingHorizontal: space[3], borderRadius: 999, borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: colors.glass }}
            >
              <QrCode size={18} color={colors.accent} aria-hidden />
              <Txt variant="bodyStrong">Show my QR</Txt>
              <Txt variant="small" tone="muted">
                {nextPass.label}
              </Txt>
            </Pressable>
          )}
        </View>
        <TimeSelector value={when} onChange={setWhen} timeline={timeline} error={timelineError} />
        {body}
        <HomeTiles {...tiles} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
          <SimulatedChip freshness="Crowd levels come from simulated gate scans" />
          <PhotoCredits photos={photos} />
        </View>
      </ScrollView>
      {/* Phone: the one primary action floats at the bottom. Laptop: it sits inside the Best card. */}
      {!isLaptop && best && (
        <PrimaryAction label="Get timed entry" hint={best.name} icon={<Ticket size={18} color={colors.onCta} />} onPress={() => onGetEntry(best.id)} />
      )}
    </View>
  );
}
