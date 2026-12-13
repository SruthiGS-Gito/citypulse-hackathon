import { Headphones, Pause, Play } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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

/** The one audio card colour (DESIGN.md): maroon gradient, white text and glyphs. */
export const MAROON = { from: '#7A1F3D', to: '#4A1228', soft: '#F3D9E1' } as const;

/** Maroon gradient fill behind its children. */
export function MaroonFill({ children, style }: { children?: ReactNode; style?: object }) {
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: MAROON.to }, style]}>
      <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="maroon" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={MAROON.from} />
              <Stop offset="1" stopColor={MAROON.to} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#maroon)" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/** White round play / pause button for maroon cards. */
export function MaroonPlay({ playing, size = 44, label, onPress }: { playing: boolean; size?: number; label: string; onPress?: () => void }) {
  const Icon = playing ? Pause : Play;
  const body = (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
      <Icon size={size * 0.42} color={MAROON.to} fill={MAROON.to} aria-hidden />
    </View>
  );
  if (!onPress) return <View aria-hidden>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ minWidth: touch.min, minHeight: touch.min, alignItems: 'center', justifyContent: 'center' }}>
      {body}
    </Pressable>
  );
}

/**
 * One audio card: maroon gradient, white headphones, place name, duration. Places without a
 * verified script say "Audio coming soon" and can't be played (scripts are never invented).
 */
export function AudioCard({ title, duration, playing, onPlay, width = 200 }: { title: string; duration?: string; playing?: boolean; onPlay?: () => void; width?: number }) {
  const inner = (
    <MaroonFill style={{ width, aspectRatio: 1, borderRadius: radius.card, padding: space[4], justifyContent: 'space-between' }}>
      <View aria-hidden style={{ width: 28, height: 28 }}>
        <Headphones size={28} color="#FFFFFF" />
      </View>
      <View style={{ gap: space[1] }}>
        <Txt variant="h4" color="#FFFFFF" numberOfLines={2}>
          {title}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], minHeight: touch.min }}>
          <Txt variant="small" color={MAROON.soft} style={{ flexShrink: 1 }}>
            {onPlay ? duration : 'Audio coming soon'}
          </Txt>
          {onPlay && <MaroonPlay playing={!!playing} label="" />}
        </View>
      </View>
    </MaroonFill>
  );
  if (!onPlay)
    return (
      <View accessible accessibilityLabel={`${title}: audio coming soon`} accessibilityState={{ disabled: true }}>
        {inner}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${title}, ${duration ?? ''}`}
      onPress={onPlay}
      style={(s) => ({ opacity: (s as { hovered?: boolean }).hovered ? 0.92 : 1, borderRadius: radius.card })}
    >
      {inner}
    </Pressable>
  );
}
