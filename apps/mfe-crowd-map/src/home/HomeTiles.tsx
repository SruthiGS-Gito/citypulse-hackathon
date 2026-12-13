import { Compass, Headphones, Route, Ticket } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, GlassCard, radius, space, Txt, useTheme } from '@citypulse/shared';

export interface TileActions {
  onOpenPass: () => void;
  onOpenAudio: () => void;
  onOpenPlan: () => void;
  onOpenExplore: () => void;
}

/** Four feature tiles: icon, one line, one button each. */
export function HomeTiles({ onOpenPass, onOpenAudio, onOpenPlan, onOpenExplore }: TileActions) {
  const tiles = [
    { key: 'plan', title: 'Plan my visit', text: 'A quiet-first route for the time you have.', cta: 'Plan a visit', Icon: Route, onPress: onOpenPlan },
    { key: 'audio', title: 'Audio walk', text: 'Museum compound loop with audio stops.', cta: 'Start listening', Icon: Headphones, onPress: onOpenAudio },
    { key: 'pass', title: 'CityPass', text: 'Timed QR entry for your slot.', cta: 'View pass', Icon: Ticket, onPress: onOpenPass },
    { key: 'explore', title: 'Explore', text: 'All 12 places, details and crowd levels.', cta: 'Explore places', Icon: Compass, onPress: onOpenExplore },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
      {tiles.map(({ key, ...t }) => (
        <Tile key={key} {...t} />
      ))}
    </View>
  );
}

function Tile({
  title,
  text,
  cta,
  Icon,
  onPress,
}: {
  title: string;
  text: string;
  cta: string;
  Icon: typeof Ticket;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassCard style={{ flexGrow: 1, flexBasis: 220, gap: space[2.5] }}>
      <View
        aria-hidden
        style={{ width: 40, height: 40, borderRadius: radius.lg, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon size={20} color={colors.accent} />
      </View>
      <Txt variant="h4">{title}</Txt>
      <Txt variant="small" tone="muted" style={{ flexGrow: 1 }}>
        {text}
      </Txt>
      <Button kind="neutral" label={cta} onPress={onPress} style={{ alignSelf: 'flex-start', minHeight: 44, paddingVertical: space[2] }} />
    </GlassCard>
  );
}
