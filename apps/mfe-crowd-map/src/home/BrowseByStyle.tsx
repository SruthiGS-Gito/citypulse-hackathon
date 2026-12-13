import { useState } from 'react';
import { View } from 'react-native';
import { allTags, Grid, hasTag, photosFor, Segmented, space, Txt, type Attraction, type Photo } from '@citypulse/shared';
import { PlaceCard } from './PlaceCard';

/**
 * Taste browsing: one equal-width segmented row of style tags, and the matching places as cards.
 * Every tag comes from the data and cites a source (docs/SOURCES.md); nothing is invented here.
 */
export function BrowseByStyle({ items, photos, onOpen, showStatus }: { items: Attraction[]; photos: Photo[]; onOpen: (id: string) => void; showStatus: boolean }) {
  const tags = allTags(items);
  const [selected, setSelected] = useState<string | null>(null);
  if (tags.length === 0) return null;
  const tag = selected ?? tags[0].label;
  const matches = items.filter((a) => hasTag(a, tag));
  return (
    <View style={{ gap: space[3] }}>
      <Txt variant="h2" accessibilityRole="header">
        Browse by style
      </Txt>
      <Segmented
        label="Browse by style"
        scroll
        segmentWidth={168}
        segments={tags.map((t) => ({ value: t.label, label: t.label, a11y: `${t.label}, ${t.count} ${t.count === 1 ? 'place' : 'places'}` }))}
        value={tag}
        onChange={setSelected}
      />
      <Grid min={260}>
        {matches.map((a) => (
          <PlaceCard key={a.id} a={a} photo={photosFor(photos, a.id)[0]} onOpen={onOpen} showStatus={showStatus} />
        ))}
      </Grid>
    </View>
  );
}
