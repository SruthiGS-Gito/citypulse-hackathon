import { CheckCircle2, CloudOff, Download, Headphones, Play, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import {
  Button,
  CardGrid,
  EmptyState,
  ErrorState,
  haversineKm,
  LoadingSkeleton,
  MediaCard,
  radius,
  space,
  touch,
  Txt,
  useBreakpoint,
  useTheme,
  walkMinutes,
  type Walk,
} from '@citypulse/shared';
import { PlayButton, StopCover } from './parts';
import { fmtTime, useAudioPlayer, WALK_ID, type WalkSource } from './player';

export interface WalkSummary {
  id: string;
  title: string;
  stops: Walk['stops'];
  km: number;
  walkMin: number;
}

function summarise(id: string, title: string, stops: Walk['stops']): WalkSummary {
  return {
    id,
    title,
    stops,
    km: stops.slice(1).reduce((km, s, i) => km + haversineKm(stops[i].location, s.location), 0),
    walkMin: stops.slice(1).reduce((m, s, i) => m + (walkMinutes(stops[i].location, s.location) ?? 0), 0),
  };
}

export function SavedBadge({ source, saved }: { source: WalkSource; saved: boolean }) {
  const { colors } = useTheme();
  const text = source === 'offline-copy' ? 'Offline copy' : saved ? 'Saved offline (text)' : 'Online only';
  const Icon = source === 'offline-copy' || !saved ? CloudOff : Download;
  return (
    <View
      accessible
      accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], alignSelf: 'flex-start', paddingHorizontal: space[2], paddingVertical: space[1], borderRadius: radius.full, borderWidth: 1, borderColor: colors.border }}
    >
      <Icon size={14} color={colors.textMuted} aria-hidden />
      <Txt variant="small" tone="muted">
        {text}
      </Txt>
    </View>
  );
}

/** Route illustration: the stops' relative positions on a gradient (schematic, decorative). */
export function RouteArt({ stops, active, height = 170 }: { stops: Walk['stops']; active: number; height?: number | '100%' }) {
  const { colors } = useTheme();
  const W = 400;
  const H = 225;
  if (stops.length === 0) return null;
  const lats = stops.map((s) => s.location.lat);
  const lngs = stops.map((s) => s.location.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const px = (lng: number) => 50 + ((lng - minLng) / (maxLng - minLng || 1)) * (W - 100);
  const py = (lat: number) => 40 + (1 - (lat - minLat) / (maxLat - minLat || 1)) * (H - 80);
  const d = stops.map((s, i) => `${i ? 'L' : 'M'}${px(s.location.lng)},${py(s.location.lat)}`).join(' ');
  return (
    <View style={{ height }} aria-hidden>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="route-bg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.mapLand} />
            <Stop offset="1" stopColor={colors.accent} stopOpacity="0.18" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={W} height={H} fill="url(#route-bg)" />
        <Path d={d} stroke={colors.accent} strokeWidth={3} strokeDasharray="8 6" fill="none" strokeLinecap="round" />
        {stops.map((s, i) => (
          <Circle key={s.order} cx={px(s.location.lng)} cy={py(s.location.lat)} r={i === active ? 11 : 8} fill={i === active ? colors.accent : colors.surfaceRaised} stroke={colors.text} strokeWidth={2} />
        ))}
        {stops.map((s, i) => (
          <SvgText key={`t${s.order}`} x={px(s.location.lng)} y={py(s.location.lat) + 4} fontSize={10} fontWeight="700" fill={i === active ? colors.onAccent : colors.text} textAnchor="middle">
            {s.order}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

/** Audio library: search, "Continue listening", and the walks as playlist cards. */
export function AudioScreen({ onOpenWalk }: { onOpenWalk: (walkId: string) => void }) {
  const { colors } = useTheme();
  const { isLaptop, isWide } = useBreakpoint();
  const p = useAudioPlayer();
  const [q, setQ] = useState('');
  if (p.walk.status === 'loading') return <LoadingSkeleton blocks={[56, 180, 260]} />;
  if (p.walk.status === 'error')
    return <ErrorState title="Can't load the audio walks" message="The server didn't respond and there is no saved copy on this device yet." onRetry={p.walk.reload} />;
  const { source, saved } = p.walk.data;
  const walks = [summarise(WALK_ID, p.title, p.stops)];
  const query = q.trim().toLowerCase();
  const shown = walks.filter((w) => !query || w.title.toLowerCase().includes(query) || w.stops.some((s) => s.title.toLowerCase().includes(query)));
  const resume = p.progress && p.stops[p.progress.stop];

  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[16], gap: space[6] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Headphones size={32} color={colors.accent} aria-hidden />
        <Txt variant="display" accessibilityRole="header">
          Audio
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: touch.comfortable, paddingHorizontal: space[4], borderRadius: radius.xl, borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: colors.glass, maxWidth: 560 }}>
        <Search size={18} color={colors.textMuted} aria-hidden />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search walks and stops"
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel="Search walks and stops"
          style={{ flex: 1, minHeight: 44, color: colors.text, fontSize: 15, outlineStyle: 'none' } as object}
        />
      </View>

      {resume && !query && (
        <View style={{ gap: space[3] }}>
          <Txt variant="h3" accessibilityRole="header">
            Continue listening
          </Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Continue listening: stop ${resume.order}, ${resume.title}`}
            onPress={() => p.playWalk(p.progress?.stop ?? 0)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.xl, borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: colors.glass, maxWidth: 560 }}
          >
            <View style={{ width: 64, height: 64, borderRadius: radius.md, overflow: 'hidden' }}>
              <StopCover attractionId={resume.attractionId} photos={p.photos} size={64} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong" numberOfLines={1}>
                {resume.order}. {resume.title}
              </Txt>
              <Txt variant="small" tone="muted">
                {p.title} · stop {resume.order} of {p.stops.length}
              </Txt>
            </View>
            <Play size={22} color={colors.accent} aria-hidden />
          </Pressable>
        </View>
      )}

      <View style={{ gap: space[3] }}>
        <Txt variant="h3" accessibilityRole="header">
          Walks
        </Txt>
        {shown.length === 0 ? (
          <EmptyState title="No walk matches" message="Try another word, such as a place name." />
        ) : (
          <CardGrid columns={isWide ? 3 : isLaptop ? 2 : 1}>
            {shown.map((w) => (
              <MediaCard
                key={w.id}
                title={w.title}
                accessibilityLabel={`${w.title}, ${w.stops.length} stops`}
                media={<RouteArt stops={w.stops} active={-1} height="100%" />}
                footer={
                  <View style={{ gap: space[3] }}>
                    <SavedBadge source={source} saved={saved} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
                      <Button label="Open walk" kind="neutral" onPress={() => onOpenWalk(w.id)} />
                      <PlayButton playing={false} onPress={() => p.playWalk(0)} size={48} label={`Play ${w.title}`} />
                    </View>
                  </View>
                }
              >
                <Txt tone="muted">
                  {w.stops.length} stops · ~{Math.round(p.totalSeconds / 60)} min listening · ~{w.walkMin} min walking
                </Txt>
              </MediaCard>
            ))}
          </CardGrid>
        )}
      </View>
    </ScrollView>
  );
}

/** One walk: cover header, Play, and the track list (current stop highlighted). */
export function WalkScreen({ walkId, onBack }: { walkId: string; onBack: () => void }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const p = useAudioPlayer();
  if (walkId !== WALK_ID) return <EmptyState title="Walk not found" message="This walk doesn't exist. Open Audio to see all walks." />;
  if (p.walk.status === 'loading') return <LoadingSkeleton blocks={[220, 320]} />;
  if (p.walk.status === 'error') return <ErrorState title="Can't load the walk" message="The server didn't respond and there is no saved copy on this device yet." onRetry={p.walk.reload} />;
  const { source, saved } = p.walk.data;
  const w = summarise(WALK_ID, p.title, p.stops);
  const playingThis = p.active && p.playing;

  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[16], gap: space[5] }}>
      <View style={{ flexDirection: isLaptop ? 'row' : 'column', gap: space[5], alignItems: isLaptop ? 'flex-end' : 'stretch' }}>
        <View style={{ width: isLaptop ? 280 : '100%', aspectRatio: 16 / 9, borderRadius: radius['2xl'], overflow: 'hidden' }}>
          <RouteArt stops={w.stops} active={p.active ? p.index : -1} height="100%" />
        </View>
        <View style={{ flex: 1, gap: space[2] }}>
          <Txt variant="eyebrow" color={colors.accent}>
            Audio walk
          </Txt>
          <Txt variant="display" accessibilityRole="header">
            {w.title}
          </Txt>
          <Txt tone="muted">
            {w.stops.length} stops · ~{Math.round(p.totalSeconds / 60)} min listening · ~{w.km.toFixed(1)} km straight line · ~{w.walkMin} min walking
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], marginTop: space[2] }}>
            <Button label={playingThis ? 'Pause' : p.active ? 'Resume' : 'Play walk'} onPress={() => (p.active ? p.toggle() : p.playWalk(0))} />
            <SavedBadge source={source} saved={saved} />
          </View>
        </View>
      </View>

      <View accessibilityLabel="Stops" style={{ borderRadius: radius['2xl'], borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: colors.glass, overflow: 'hidden' }}>
        {w.stops.map((s, i) => {
          const on = p.active && i === p.index;
          return (
            <Pressable
              key={s.order}
              accessibilityRole="button"
              accessibilityLabel={`${on ? 'Now playing: ' : 'Play '}stop ${s.order}, ${s.title}, about ${fmtTime(p.stopSeconds(i))}`}
              onPress={() => p.playWalk(i)}
              style={(st) => ({
                minHeight: 64,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                paddingHorizontal: space[4],
                borderTopWidth: i ? 1 : 0,
                borderTopColor: colors.glassBorder,
                backgroundColor: on ? colors.accentSoft : (st as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
              })}
            >
              <Txt variant="h4" color={on ? colors.accent : colors.textMuted} style={{ width: 24, textAlign: 'center' }}>
                {s.order}
              </Txt>
              <View style={{ width: 44, height: 44, borderRadius: radius.md, overflow: 'hidden' }}>
                <StopCover attractionId={s.attractionId} photos={p.photos} size={44} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt variant="bodyStrong" numberOfLines={1} color={on ? colors.accent : colors.text}>
                  {s.title}
                </Txt>
                <Txt variant="small" tone="muted">
                  {on ? (p.playing ? 'Playing' : 'Paused') : 'Draft from cited sources'}
                </Txt>
              </View>
              <Txt variant="small" tone="muted">
                ~{fmtTime(p.stopSeconds(i))}
              </Txt>
              <View accessible accessibilityLabel={saved ? 'Saved offline (text)' : 'Online only'}>
                {saved ? <CheckCircle2 size={18} color={colors.textMuted} aria-hidden /> : <CloudOff size={18} color={colors.textMuted} aria-hidden />}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Txt variant="small" tone="muted">
        "Saved offline" means the text is stored in this browser. The voice is your device's own; some voices (for example "Online" voices) still need a connection.
      </Txt>
    </ScrollView>
  );
}
