import { CheckCircle2, CloudOff, Download, Headphones } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import {
  api,
  Button,
  EmptyState,
  ErrorState,
  getRecentPlace,
  haversineKm,
  LoadingSkeleton,
  Page,
  radius,
  space,
  touch,
  Txt,
  useBreakpoint,
  useRequest,
  useTheme,
  walkMinutes,
  type Walk,
  PageHeader,
  SectionTitle,
} from '@citypulse/shared';
import { AudioCard, MAROON, MaroonFill, MaroonPlay, StopCover } from './parts';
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

/** Audio, Spotify / Audible style: the place you were looking at first, then every place by distance. */
export function AudioScreen({ onOpenWalk }: { onOpenWalk: (walkId: string) => void }) {
  const { isLaptop } = useBreakpoint();
  const p = useAudioPlayer();
  const places = useRequest((s) => api.attractions(s), []);
  if (p.walk.status === 'loading' || places.status === 'loading') return <LoadingSkeleton blocks={[56, 200, 240]} />;
  if (p.walk.status === 'error')
    return <ErrorState title="Can't load the audio walk" message="The server didn't respond and there is no saved copy on this device yet." onRetry={p.walk.reload} />;
  const { source, saved } = p.walk.data;
  const stopIndex = (aid: string) => p.stops.findIndex((s) => s.attractionId === aid);
  const all = places.status === 'success' ? places.data : [];
  const recent = getRecentPlace();
  const firstId = (recent && all.some((a) => a.id === recent) ? recent : null) ?? p.stops[0]?.attractionId;
  const first = all.find((a) => a.id === firstId);
  const firstName = first?.name ?? p.stops.find((s) => s.attractionId === firstId)?.title ?? 'Museum compound';
  const firstLabel = recent && first ? 'You were looking at' : 'Start here';
  const origin = first?.location ?? p.stops[0]?.location;
  // places with a script (Play) first, "Audio coming soon" last; then nearest first, with places
  // whose coordinates aren't verified after the verified ones
  const rail = [...all].sort((a, b) => {
    const ap = stopIndex(a.id) >= 0 ? 0 : 1;
    const bp = stopIndex(b.id) >= 0 ? 0 : 1;
    if (ap !== bp) return ap - bp;
    const av = a.locationStatus === 'VERIFIED_APPROX' ? 0 : 1;
    const bv = b.locationStatus === 'VERIFIED_APPROX' ? 0 : 1;
    if (av !== bv) return av - bv;
    return origin ? haversineKm(origin, a.location) - haversineKm(origin, b.location) : 0;
  });
  const dur = (i: number) => `~${fmtTime(p.stopSeconds(i))}`;
  const play = (i: number) => (p.active && p.index === i ? p.toggle() : p.playWalk(i));
  const fi = firstId ? stopIndex(firstId) : -1;
  const w = summarise(WALK_ID, p.title, p.stops);

  return (
    <Page>
      <PageHeader title="Audio" subtitle="Short stories read aloud at each stop of the walk" />

      {/* First card: the place being viewed (or the walk's first stop) */}
      <MaroonFill style={{ borderRadius: radius.card, padding: isLaptop ? space[8] : space[6], maxWidth: 840 }}>
        <View style={{ flexDirection: isLaptop ? 'row' : 'column', alignItems: isLaptop ? 'center' : 'flex-start', gap: space[6] }}>
          <View style={{ width: 96, height: 96, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <Headphones size={48} color="#FFFFFF" aria-hidden />
          </View>
          <View style={{ flex: isLaptop ? 1 : undefined, gap: space[1] }}>
            <Txt variant="small" color={MAROON.soft}>
              {firstLabel}
            </Txt>
            <Txt variant="display" color="#FFFFFF" accessibilityRole="header" aria-level={2}>
              {firstName}
            </Txt>
            <Txt color={MAROON.soft}>{fi >= 0 ? `Stop ${fi + 1} of ${p.title} · ${dur(fi)}` : 'Audio coming soon for this place'}</Txt>
          </View>
          {fi >= 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${p.active && p.playing && p.index === fi ? 'Pause' : 'Play'} ${firstName}`}
              onPress={() => play(fi)}
              style={(s) => ({ height: 52, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[6], borderRadius: radius.control, backgroundColor: (s as { hovered?: boolean }).hovered ? '#F3E8EC' : '#FFFFFF' })}
            >
              <MaroonPlay playing={p.active && p.playing && p.index === fi} size={28} label="" />
              <Txt variant="h4" color={MAROON.to}>
                {p.active && p.playing && p.index === fi ? 'Pause' : 'Play'}
              </Txt>
            </Pressable>
          )}
        </View>
      </MaroonFill>

      {/* Every place, nearest first */}
      <View style={{ gap: space[3] }}>
        <SectionTitle>All places</SectionTitle>
        {places.status === 'error' ? (
          <Txt tone="muted">Places can&apos;t be loaded right now.</Txt>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[4], paddingBottom: space[2] }} accessibilityLabel="All places, nearest first">
            {rail.map((a) => {
              const i = stopIndex(a.id);
              return <AudioCard key={a.id} title={a.name} duration={i >= 0 ? dur(i) : undefined} playing={p.active && p.playing && p.index === i} onPlay={i >= 0 ? () => play(i) : undefined} />;
            })}
          </ScrollView>
        )}
      </View>

      {/* The full walk */}
      <View style={{ gap: space[3] }}>
        <SectionTitle>The full walk</SectionTitle>
        <MaroonFill style={{ borderRadius: radius.card, padding: space[6], maxWidth: 840 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[4] }}>
            <Headphones size={28} color="#FFFFFF" aria-hidden />
            <View style={{ flex: 1, minWidth: 200, gap: space[1] }}>
              <Txt variant="h3" color="#FFFFFF">
                {w.title}
              </Txt>
              <Txt variant="small" color={MAROON.soft}>
                {w.stops.length} stops · ~{Math.round(p.totalSeconds / 60)} min listening · ~{w.walkMin} min walking
              </Txt>
            </View>
            <Pressable accessibilityRole="link" onPress={() => onOpenWalk(w.id)} style={{ height: touch.min, justifyContent: 'center', paddingHorizontal: space[3], borderRadius: radius.control, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' }}>
              <Txt variant="bodyStrong" color="#FFFFFF">
                Open walk
              </Txt>
            </Pressable>
            <MaroonPlay playing={p.active && p.playing} label={p.active && p.playing ? 'Pause the walk' : 'Play the walk from stop 1'} onPress={() => (p.active ? p.toggle() : p.playWalk(0))} />
          </View>
        </MaroonFill>
        <SavedBadge source={source} saved={saved} />
      </View>
    </Page>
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
    <Page gap={space[5]}>
      <View style={{ flexDirection: isLaptop ? 'row' : 'column', gap: space[5], alignItems: isLaptop ? 'flex-end' : 'stretch' }}>
        <MaroonFill style={{ width: isLaptop ? 280 : '100%', aspectRatio: 16 / 9, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' }}>
          <Headphones size={56} color="#FFFFFF" aria-hidden />
        </MaroonFill>
        <View style={{ flex: 1, gap: space[2] }}>
          <Txt variant="eyebrow" tone="muted">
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
    </Page>
  );
}
