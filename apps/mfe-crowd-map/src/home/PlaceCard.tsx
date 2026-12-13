import { Footprints } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { COMPOUND, PhotoFrame, radius, space, StatusWord, Txt, useTheme, walkLabel, walkMinutes, type Attraction, type Photo } from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';

/**
 * Glance card (DESIGN.md): 4:3 photo with a corner credit, name, one status word, walk time.
 * The whole top opens the place; an optional action (e.g. Directions) sits below, outside the
 * pressable, so controls are never nested.
 */
export function PlaceCard({
  a,
  photo,
  onOpen,
  showStatus = true,
  action,
  centered = false,
}: {
  a: Attraction;
  photo?: Photo;
  onOpen: (id: string) => void;
  showStatus?: boolean;
  action?: ReactNode;
  centered?: boolean;
}) {
  const { colors } = useTheme();
  const level = showStatus ? levelOf(a) : null;
  return (
    <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${a.name}${level ? `, ${levelOf(a) === 'green' ? 'Quiet' : levelOf(a) === 'amber' ? 'Busy' : 'Packed'}` : ''}. Open details.`}
        onPress={() => onOpen(a.id)}
        {...({ dataSet: { nounderline: 'true' } } as object)}
        style={(s) => ({ opacity: (s as { hovered?: boolean }).hovered ? 0.92 : 1 })}
      >
        <PhotoFrame photo={photo} category={a.category} name={a.name} ratio="photo" />
        <View style={{ padding: space[4], gap: space[1], alignItems: centered ? 'center' : 'stretch' }}>
          <Txt variant="h4" numberOfLines={2} style={{ textAlign: centered ? 'center' : 'left' }}>
            {a.name}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap', justifyContent: centered ? 'center' : 'flex-start' }}>
            <StatusWord level={level} />
            {!a.dayTrip ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Footprints size={14} color={colors.textSubtle} aria-hidden />
                <Txt variant="small" tone="subtle">
                  {walkLabel(walkMinutes(COMPOUND, a.location))}
                </Txt>
              </View>
            ) : (
              <Txt variant="small" tone="subtle">
                Day trip
              </Txt>
            )}
          </View>
        </View>
      </Pressable>
      {action && <View style={{ paddingHorizontal: space[4], paddingBottom: space[4], alignItems: centered ? 'center' : 'flex-start' }}>{action}</View>}
    </View>
  );
}
