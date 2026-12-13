import { Pause, Play } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { api, CoverPhoto, Illustration, radius, space, touch, Txt, useRequest, useTheme, type Photo } from '@citypulse/shared';
import { WALK_ID } from './player';
import { hasVoiceFor, useVoices } from './speech';

const STOP_KIND: Record<string, string> = {
  'napier-museum': 'museum',
  'thiruvananthapuram-zoo': 'zoo',
  'sree-chitra-art-gallery': 'art gallery',
  'kanakakkunnu-palace': 'palace grounds',
};

/** Square or wide cover for a stop: the approved photo if we have one, else an illustration. */
export function StopCover({ attractionId, photos, size }: { attractionId?: string; photos: Photo[]; size: number | '100%' }) {
  const photo = photos.find((p) => p.attractionId === attractionId);
  return photo ? (
    <CoverPhoto photo={photo} height={size} />
  ) : (
    <Illustration category={STOP_KIND[attractionId ?? ''] ?? 'museum'} height={size} label="Illustration for this stop. No verified photo yet." />
  );
}

export function PlayButton({ playing, onPress, size = 56, label }: { playing: boolean; onPress: () => void; size?: number; label?: string }) {
  const { colors } = useTheme();
  const Icon = playing ? Pause : Play;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? (playing ? 'Pause' : 'Play')}
      onPress={onPress}
      style={{ width: size, height: size, minWidth: touch.min, minHeight: touch.min, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}
    >
      <Icon size={size * 0.42} color={colors.onPrimary} fill={colors.onPrimary} aria-hidden />
    </Pressable>
  );
}

export function IconButton({ label, onPress, disabled, children, caption }: { label: string; onPress: () => void; disabled?: boolean; children: ReactNode; caption?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ minWidth: touch.min, minHeight: touch.min, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
    >
      {children}
      {caption && (
        <Txt variant="caption" tone="muted">
          {caption}
        </Txt>
      )}
    </Pressable>
  );
}

/**
 * Language chips. English is the reviewed draft. Malayalam can only be chosen when the walk has
 * reviewed Malayalam text AND this device has a Malayalam (ml) voice; otherwise the chip says why.
 * Nothing machine-translated is ever shown as final.
 */
export function LangChips() {
  const { colors } = useTheme();
  const voices = useVoices();
  const ml = useRequest((s) => api.walk(WALK_ID, 'ml', s), []);
  const reviewed = ml.status === 'success' && ml.data.stops.length > 0 && ml.data.stops.every((s) => s.lang === 'ml' && s.fallbackFrom === null && s.textStatus === 'HUMAN_REVIEWED');
  const voice = hasVoiceFor(voices, 'ml');
  const mlNote = !reviewed ? 'Needs review' : !voice ? 'No Malayalam voice on this device' : 'Not built yet';
  const chip = (label: string, on: boolean, note?: string) => (
    <View
      key={label}
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled: !on }}
      accessibilityLabel={note ? `${label}: ${note}` : label}
      style={{
        minHeight: touch.min,
        paddingHorizontal: space[4],
        borderRadius: radius.full,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: on ? colors.primary : colors.border,
        backgroundColor: on ? colors.primary : 'transparent',
      }}
    >
      <Txt variant="bodyStrong" color={on ? colors.onPrimary : colors.textMuted}>
        {note ? `${label} · ${note}` : label}
      </Txt>
    </View>
  );
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Language" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      {chip('English', true)}
      {chip('മലയാളം', false, mlNote)}
    </View>
  );
}
