import { Ticket } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  crowdRank,
  EmptyState,
  ErrorState,
  Grid,
  LoadingSkeleton,
  Page,
  PrimaryAction,
  space,
  toKmFromCompound,
  Txt,
  useAttractionsAt,
  useBreakpoint,
  usePrimaryActionClearance,
  useTheme,
  type Attraction,
  type Photo,
} from '@citypulse/shared';
import { BestNowCard } from './home/BestNowCard';
import { BrowseByStyle } from './home/BrowseByStyle';
import { greeting, homePicks } from './home/homePicks';
import type { TileActions } from './home/HomeTiles';
import { MapPreview } from './home/MapPreview';
import { PlaceCard } from './home/PlaceCard';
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

export function HomeScreen({ onOpenAttraction, onGetEntry, onRunDemo, photos = [], ...tiles }: HomeScreenProps) {
  const { colors } = useTheme();
  const { isWide, isLaptop } = useBreakpoint();
  const actionClearance = usePrimaryActionClearance();
  const { places: attractions } = useAttractionsAt('now');
  // first photo of each place is its cover
  const photoById = Object.fromEntries([...photos].reverse().map((p) => [p.attractionId, p]));
  const picks = attractions.status === 'success' ? homePicks(attractions.data, photoById) : undefined;
  const best = picks?.best;

  let body: ReactNode;
  if (attractions.status === 'loading') {
    body = <LoadingSkeleton blocks={[320, 240]} />;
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
      <BestNowCard a={best} photo={photoById[best.id]} skip={picks.skip} noData={picks.noData} onOpen={onOpenAttraction} onGetEntry={onGetEntry} onRunDemo={onRunDemo} />
    );
    const mapItems = [best, ...(picks.skip ? [picks.skip] : []), ...picks.more];
    const map = <MapPreview items={mapItems} noData={picks.noData} onOpen={onOpenAttraction} onOpenMap={tiles.onOpenExplore} height={isWide ? 280 : 220} />;
    const three = (
      <View style={{ gap: space[3] }}>
        <Txt variant="h2" accessibilityRole="header">
          Also nearby
        </Txt>
        <Grid min={isWide ? 320 : 260}>
          {picks.more.slice(0, 3).map((a) => (
            <PlaceCard key={a.id} a={a} photo={photoById[a.id]} onOpen={onOpenAttraction} showStatus={!picks.noData} />
          ))}
        </Grid>
      </View>
    );
    body = (
      <>
        {isWide ? (
          <View style={{ flexDirection: 'row', gap: space[6], alignItems: 'stretch' }}>
            <View style={{ flex: 2, minWidth: 0 }}>{card}</View>
            <View style={{ flex: 1, minWidth: 0 }}>{map}</View>
          </View>
        ) : (
          card
        )}
        {three}
        {!isWide && map}
        <BrowseByStyle items={attractions.data} photos={photos} onOpen={onOpenAttraction} showStatus={!picks.noData} />
      </>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Page gap={space[8]} clearance={isLaptop ? 0 : actionClearance}>
        <View style={{ gap: space[1] }}>
          <Txt variant="h4" tone="muted">
            {greeting()}
          </Txt>
          <Txt variant="display" accessibilityRole="header" aria-level={1}>
            Where should we go right now?
          </Txt>
        </View>
        {body}
      </Page>
      {/* Phone: the one primary action floats at the bottom. Laptop: it sits inside the Best card. */}
      {!isLaptop && best && (
        <PrimaryAction label="Get timed entry" hint={best.name} icon={<Ticket size={18} color={colors.onCta} />} onPress={() => onGetEntry(best.id)} />
      )}
    </View>
  );
}
