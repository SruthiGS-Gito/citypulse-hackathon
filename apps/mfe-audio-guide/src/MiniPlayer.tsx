import { ChevronDown, ChevronUp, Info, ListMusic, SkipBack, SkipForward, X } from 'lucide-react-native';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { elevation, radius, space, touch, Txt, useBreakpoint, useTheme, PhotoCredit 
} from '@citypulse/shared';
import { LangChips, IconButton, PlayButton, StopCover } from './parts';
import { fmtTime, useAudioPlayer } from './player';
import { RATES, sentenceSeconds } from './speech';

function useStopProgress() {
  const p = useAudioPlayer();
  const done = p.lines.slice(0, p.line).reduce((t, l) => t + sentenceSeconds(l, p.rate), 0);
  const total = p.stopSeconds(p.index) || 1;
  return { done, total, frac: Math.min(1, done / total) };
}

/**
 * Docked mini player, on every app page once something has been played. Tap the title area to
 * open the full player; play/pause and next work without leaving the page.
 */
export function MiniPlayer() {
  const { colors } = useTheme();
  const p = useAudioPlayer();
  const { frac } = useStopProgress();
  if (!p.active || !p.stop) return <FullPlayer />;
  return (
    <>
      <View
        accessibilityLabel="Audio player"
        style={{
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
          marginBottom: space[2],
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          overflow: 'hidden',
          ...elevation[3],
        }}
      >
        <View style={{ height: 3, backgroundColor: colors.surfaceMuted }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(frac * 100) }}>
          <View style={{ height: 3, width: `${frac * 100}%`, backgroundColor: colors.primary }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[1], paddingHorizontal: space[2] }}>
          <IconButton label="Close player" onPress={p.close}>
            <X size={20} color={colors.textMuted} aria-hidden />
          </IconButton>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open player: stop ${p.stop.order}, ${p.stop.title}`}
            onPress={() => p.setExpanded(true)}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: touch.min }}
          >
            <View style={{ width: 40, height: 40, borderRadius: radius.md, overflow: 'hidden' }}>
              <StopCover attractionId={p.stop.attractionId} photos={p.photos} size={40} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt variant="bodyStrong" numberOfLines={1}>
                {p.stop.order}. {p.stop.title}
              </Txt>
              <Txt variant="small" tone="muted" numberOfLines={1}>
                {p.title} · {p.playing ? 'Playing' : 'Paused'}
              </Txt>
            </View>
          </Pressable>
          <PlayButton playing={p.playing} onPress={p.toggle} size={44} />
          <IconButton label="Next stop" onPress={p.next} disabled={p.index + 1 >= p.stops.length}>
            <SkipForward size={22} color={colors.text} aria-hidden />
          </IconButton>
          <IconButton label="Expand player" onPress={() => p.setExpanded(true)}>
            <ChevronUp size={22} color={colors.text} aria-hidden />
          </IconButton>
        </View>
      </View>
      <FullPlayer />
    </>
  );
}

/** Expanded player: big cover, the sentence being read, speed, language and the queue. */
export function FullPlayer() {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const p = useAudioPlayer();
  const { done, total, frac } = useStopProgress();
  if (!p.expanded || !p.stop) return null;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => p.setExpanded(false)}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 720, alignSelf: 'center', padding: space[4], gap: space[4] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton label="Close player" onPress={() => p.setExpanded(false)}>
              <ChevronDown size={26} color={colors.text} aria-hidden />
            </IconButton>
            <Txt variant="eyebrow" tone="muted">
              {p.title}
            </Txt>
            <View style={{ width: touch.min }} />
          </View>
          <View style={{ width: '100%', maxWidth: isLaptop ? 420 : undefined, aspectRatio: 1, alignSelf: 'center', borderRadius: radius['2xl'], overflow: 'hidden' }}>
            <StopCover attractionId={p.stop.attractionId} photos={p.photos} size="100%" />
          </View>
          <View style={{ gap: space[1] }}>
            <Txt variant="h2" accessibilityRole="header">
              {p.stop.order}. {p.stop.title}
            </Txt>
            {(() => {
              const ph = p.photos.find((x) => x.attractionId === p.stop?.attractionId);
              return ph ? <PhotoCredit photo={ph} /> : null;
            })()}
          </View>

          <View accessibilityLiveRegion="polite" style={{ minHeight: 88, padding: space[4], borderRadius: radius.xl, backgroundColor: colors.accentSoft, borderLeftWidth: 4, borderLeftColor: colors.primary }}>
            <Txt variant="h4">{p.lines[p.line] ?? ''}</Txt>
            {p.lines[p.line + 1] && (
              <Txt tone="muted" style={{ marginTop: space[2] }}>
                {p.lines[p.line + 1]}
              </Txt>
            )}
          </View>

          <View style={{ gap: space[1] }}>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceMuted }}>
              <View style={{ height: 6, borderRadius: 3, width: `${frac * 100}%`, backgroundColor: colors.primary }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="small" tone="muted">
                {fmtTime(done)}
              </Txt>
              <Txt variant="small" tone="muted">
                ~{fmtTime(total)}
              </Txt>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[6] }}>
            <IconButton label="Previous stop" caption="Previous" onPress={p.prev}>
              <SkipBack size={26} color={colors.text} aria-hidden />
            </IconButton>
            <PlayButton playing={p.playing} onPress={p.toggle} size={72} />
            <IconButton label="Next stop" caption="Next" onPress={p.next} disabled={p.index + 1 >= p.stops.length}>
              <SkipForward size={26} color={colors.text} aria-hidden />
            </IconButton>
          </View>

          <View style={{ gap: space[2] }}>
            <Txt variant="bodyStrong">Speed</Txt>
            <View accessibilityRole="radiogroup" accessibilityLabel="Speed" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {RATES.map((r) => {
                const on = Math.abs(r - p.rate) < 0.001;
                return (
                  <Pressable
                    key={r}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`Speed ${r} times`}
                    onPress={() => p.setRate(r)}
                    style={{ minHeight: touch.min, minWidth: 56, paddingHorizontal: space[3], borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent' }}
                  >
                    <Txt variant="bodyStrong" color={on ? colors.onPrimary : colors.text}>
                      {r}x
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: space[2] }}>
            <Txt variant="bodyStrong">Language</Txt>
            <LangChips />
          </View>

          <View style={{ gap: space[2] }}>
            <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
              <ListMusic size={18} color={colors.textMuted} aria-hidden />
              <Txt variant="bodyStrong">Queue</Txt>
            </View>
            {p.stops.map((s, i) => {
              const on = i === p.index;
              return (
                <Pressable
                  key={s.order}
                  accessibilityRole="button"
                  accessibilityLabel={`${on ? 'Now playing: ' : 'Play '}stop ${s.order}, ${s.title}`}
                  onPress={() => p.playWalk(i)}
                  style={{ minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[3], borderRadius: radius.lg, backgroundColor: on ? colors.accentSoft : 'transparent' }}
                >
                  <Txt variant="bodyStrong" color={on ? colors.accent : colors.textMuted} style={{ width: 20 }}>
                    {s.order}
                  </Txt>
                  <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                    {s.title}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    ~{fmtTime(p.stopSeconds(i))}
                  </Txt>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
            <Info size={16} color={colors.textMuted} aria-hidden />
            <Txt variant="small" tone="muted" style={{ flex: 1 }}>
              {p.mode === 'voice'
                ? `Read aloud by your device's voice${p.voiceName ? ` (${p.voiceName})` : ''}, not a recording. Best voices: Microsoft Edge. Change the voice in Settings.`
                : Platform.OS === 'web'
                  ? 'This browser has no speech voice, so subtitles advance on a timer instead.'
                  : 'Read-aloud is not available in the phone app yet, so subtitles advance on a timer.'}{' '}
              Scripts are drafts from cited sources, not yet reviewed.
            </Txt>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
