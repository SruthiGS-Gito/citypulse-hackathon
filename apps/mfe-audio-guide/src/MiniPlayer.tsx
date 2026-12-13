import { ChevronDown, ChevronUp, Settings2, SkipBack, SkipForward, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import {
  Button,
  Card,
  Disclosure,
  PageHeader,
  SectionTitle,
  elevation,
  IconButton as SharedIconButton,
  Popover,
  radius,
  Segmented,
  space,
  Tooltip,
  touch,
  Txt,
  useBreakpoint,
  useSettings,
  useTheme,
} from '@citypulse/shared';
import { IconButton, PlayButton, StopCover } from './parts';
import { fmtTime, useAudioPlayer } from './player';
import { bestVoice, RATES, sentenceSeconds, useVoices, voiceScore } from './speech';

/** Malayalam text: tag the language (screen readers, font choice) and use the Malayalam font stack. */
const ML_FONT = "'Noto Sans Malayalam', 'Nirmala UI', 'Kartika', 'Manjari', 'Rachana', sans-serif";
function mlText(lang: 'en' | 'ml') {
  return lang === 'ml' ? ({ lang: 'ml', style: { fontFamily: ML_FONT, lineHeight: 30 } } as object) : {};
}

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
export function MiniPlayer({ onExpand }: { onExpand?: () => void } = {}) {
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
            onPress={() => (onExpand ? onExpand() : p.setExpanded(true))}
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
          <IconButton label="Expand player" onPress={() => (onExpand ? onExpand() : p.setExpanded(true))}>
            <ChevronUp size={22} color={colors.text} aria-hidden />
          </IconButton>
        </View>
      </View>
      <FullPlayer />
    </>
  );
}

/**
 * Expanded player: large cover, title, scrubber, previous / play / next, and a gear popover for
 * voice, speed and subtitles. Subtitles sit in a collapsible panel.
 */
export function FullPlayer() {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const p = useAudioPlayer();
  const { done, total, frac } = useStopProgress();
  const [subs, setSubs] = useState(true);
  if (!p.expanded || !p.stop) return null;
  const photo = p.photos.find((x) => x.attractionId === p.stop?.attractionId);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => p.setExpanded(false)}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 560, alignSelf: 'center', padding: space[4], paddingBottom: space[12], gap: space[4] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56, zIndex: 20, position: 'relative' }}>
            <SharedIconButton label="Close player" onPress={() => p.setExpanded(false)}>
              <ChevronDown size={24} color={colors.text} aria-hidden />
            </SharedIconButton>
            <Txt variant="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1, textAlign: 'center' }}>
              {p.title}
            </Txt>
            <PlayerSettings subs={subs} onSubs={setSubs} />
          </View>

          <View style={{ width: '100%', maxWidth: isLaptop ? 400 : undefined, aspectRatio: 1, alignSelf: 'center', borderRadius: radius.card, overflow: 'hidden' }}>
            <StopCover attractionId={p.stop.attractionId} photos={p.photos} size="100%" />
            {photo && (
              <View pointerEvents="none" style={{ position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 6, backgroundColor: 'rgba(7,14,32,0.62)' }}>
                <Txt variant="caption" color="#F1F5F9" numberOfLines={1}>
                  Photo: {photo.author}, {photo.licence}
                </Txt>
              </View>
            )}
          </View>

          <View style={{ gap: space[1] }}>
            <Txt variant="h2" accessibilityRole="header">
              {p.stop.title}
            </Txt>
            <Txt variant="small" tone="muted">
              Stop {p.stop.order} of {p.stops.length}
            </Txt>
          </View>

          <Scrubber frac={frac} lines={p.lines.length} line={p.line} onSeek={p.seek} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -space[2] }}>
            <Txt variant="small" tone="muted">
              {fmtTime(done)}
            </Txt>
            <Txt variant="small" tone="muted">
              ~{fmtTime(total)}
            </Txt>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[8] }}>
            <IconButton label="Previous stop" onPress={p.prev}>
              <SkipBack size={28} color={colors.text} aria-hidden />
            </IconButton>
            <PlayButton playing={p.playing} onPress={p.toggle} size={72} />
            <IconButton label="Next stop" onPress={p.next} disabled={p.index + 1 >= p.stops.length}>
              <SkipForward size={28} color={colors.text} aria-hidden />
            </IconButton>
          </View>

          {p.voiceMissing && (
            <Txt variant="small" tone="muted" accessibilityLiveRegion="polite">
              Malayalam voice not available on this device. Subtitles still play.
            </Txt>
          )}
          <Disclosure title="Subtitles" hint={subs ? 'The sentence being read' : 'Hidden'} open={subs} onToggle={setSubs}>
            <View accessibilityLiveRegion="polite" style={{ minHeight: 72, gap: space[2] }} {...({ dataSet: { selectable: 'true' } } as object)}>
              <Txt variant="h4" {...mlText(p.audioLang)}>
                {p.lines[p.line] ?? ''}
              </Txt>
              {p.lines[p.line + 1] && (
                <Txt tone="muted" {...mlText(p.audioLang)}>
                  {p.lines[p.line + 1]}
                </Txt>
              )}
            </View>
          </Disclosure>

          <Disclosure title="Up next" hint={`${p.stops.length} stops`}>
            <View style={{ gap: space[1] }}>
              {p.stops.map((s, i) => {
                const on = i === p.index;
                return (
                  <Pressable
                    key={s.order}
                    accessibilityRole="button"
                    accessibilityLabel={`${on ? 'Now playing: ' : 'Play '}stop ${s.order}, ${s.title}`}
                    onPress={() => p.playWalk(i)}
                    style={{ minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[3], borderRadius: radius.control, backgroundColor: on ? colors.accentSoft : 'transparent' }}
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
          </Disclosure>

          <Txt variant="small" tone="subtle">
            {p.mode === 'voice'
              ? `Read aloud by your device's voice${p.voiceName ? ` (${p.voiceName})` : ''}, not a recording.`
              : Platform.OS === 'web'
                ? 'This browser has no speech voice, so subtitles advance on a timer.'
                : 'Read-aloud is not available in the phone app yet, so subtitles advance on a timer.'}{' '}
            Scripts are drafts from cited sources, not yet reviewed.
          </Txt>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Scrubber: tap or drag-free click to jump to a sentence; arrow keys / swipe actions step by one. */
function Scrubber({ frac, lines, line, onSeek }: { frac: number; lines: number; line: number; onSeek: (i: number) => void }) {
  const { colors } = useTheme();
  const [w, setW] = useState(1);
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel="Position in this stop"
      accessibilityValue={{ min: 1, max: Math.max(1, lines), now: line + 1, text: `Sentence ${line + 1} of ${lines}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onSeek(Math.max(0, Math.min(lines - 1, line + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={(e) => setW(e.nativeEvent.layout.width || 1)}
      onPress={(e) => onSeek(Math.max(0, Math.min(lines - 1, Math.floor((e.nativeEvent.locationX / w) * lines))))}
      {...({
        onKeyDown: (e: { key: string; preventDefault: () => void }) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onSeek(Math.max(0, Math.min(lines - 1, line + (e.key === 'ArrowRight' ? 1 : -1))));
          }
        },
      } as object)}
      style={{ height: touch.min, justifyContent: 'center' }}
    >
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceMuted }}>
        <View style={{ height: 6, borderRadius: 3, width: `${frac * 100}%`, backgroundColor: colors.primary }} />
      </View>
      <View style={{ position: 'absolute', left: `${frac * 100}%`, marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface }} />
    </Pressable>
  );
}

/** Gear popover: voice, speed, subtitles. (These used to live in Settings.) */
function PlayerSettings({ subs, onSubs }: { subs: boolean; onSubs: (v: boolean) => void }) {
  const { colors } = useTheme();
  const p = useAudioPlayer();
  const [settings, update] = useSettings();
  const voices = useVoices();
  const english = voices.filter((v) => voiceScore(v) >= 0).sort((a, b) => voiceScore(b) - voiceScore(a)).slice(0, 6);
  const auto = bestVoice(voices, null);
  return (
    <Popover
      label="Player settings"
      width={320}
      trigger={() => (
        <Tooltip text="Language, voice, speed and subtitles">
          <View style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' }}>
            <Settings2 size={22} color={colors.text} aria-hidden />
          </View>
        </Tooltip>
      )}
    >
      <Txt variant="h4">Language</Txt>
      <Segmented
        label="Audio language"
        segments={[
          { value: 'en', label: 'English' },
          { value: 'ml', label: 'മലയാളം' },
        ]}
        value={p.audioLang}
        onChange={(v) => p.setAudioLang(v === 'ml' ? 'ml' : 'en')}
      />
      {p.audioLang === 'ml' && (
        <Txt variant="small" tone="muted">
          Malayalam text is machine translated and needs review.
        </Txt>
      )}
      <Txt variant="h4" style={{ marginTop: space[2] }}>
        Voice
      </Txt>
      {p.audioLang === 'ml' ? (
        <Txt variant="small" tone="muted">
          {p.voiceName ? p.voiceName : 'Malayalam voice not available on this device'}
        </Txt>
      ) : voices.length === 0 ? (
        <Txt variant="small" tone="muted">
          No read-aloud voices on this device, so subtitles advance on a timer.
        </Txt>
      ) : (
        <View style={{ gap: space[1] }}>
          {[{ uri: null as string | null, label: auto ? `Automatic (${auto.name})` : 'Automatic' }, ...english.map((v) => ({ uri: v.voiceURI as string | null, label: v.name }))].map((o) => {
            const on = settings.voiceURI === o.uri;
            return (
              <Pressable
                key={o.uri ?? 'auto'}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => update({ voiceURI: o.uri })}
                style={{ minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[2], borderRadius: radius.control, backgroundColor: on ? colors.accentSoft : 'transparent' }}
              >
                <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: on ? colors.primary : colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                  {on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />}
                </View>
                <Txt variant="small" numberOfLines={1} style={{ flex: 1 }}>
                  {o.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      )}
      <Txt variant="h4" style={{ marginTop: space[2] }}>
        Speed
      </Txt>
      <Segmented label="Speed" scroll segmentWidth={64} segments={RATES.map((r) => ({ value: String(r), label: `${r}x` }))} value={String(RATES.find((r) => Math.abs(r - p.rate) < 0.001) ?? '')} onChange={(v) => p.setRate(Number(v))} />
      <Txt variant="h4" style={{ marginTop: space[2] }}>
        Subtitles
      </Txt>
      <Segmented label="Subtitles" segments={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} value={subs ? 'on' : 'off'} onChange={(v) => onSubs(v === 'on')} />
    </Popover>
  );
}

/**
 * Now playing as a page inside the app shell (wide screens): cover on the left (max 420 px);
 * title, stop number, scrubber and previous / play / next on the right; the stop list below.
 */
export function NowPlaying({ onBrowse }: { onBrowse: () => void }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const p = useAudioPlayer();
  const { done, total, frac } = useStopProgress();
  const [subs, setSubs] = useState(true);
  if (!p.active || !p.stop) {
    return (
      <View style={{ gap: space[4], alignItems: 'flex-start' }}>
        <PageHeader title="Now playing" subtitle="Nothing is playing yet" />
        <Button label="Browse audio" onPress={onBrowse} />
      </View>
    );
  }
  const photo = p.photos.find((x) => x.attractionId === p.stop?.attractionId);
  return (
    <View style={{ gap: space[6] }}>
      <PageHeader title="Now playing" subtitle={p.title} action={<PlayerSettings subs={subs} onSubs={setSubs} />} />
      <View style={{ flexDirection: isLaptop ? 'row' : 'column', gap: space[8], alignItems: isLaptop ? 'center' : 'stretch' }}>
        <View style={{ width: isLaptop ? '42%' : '100%', maxWidth: 420, aspectRatio: 1, borderRadius: radius.card, overflow: 'hidden', alignSelf: isLaptop ? 'flex-start' : 'center' }}>
          <StopCover attractionId={p.stop.attractionId} photos={p.photos} size="100%" />
          {photo && (
            <View pointerEvents="none" style={{ position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 6, backgroundColor: 'rgba(7,14,32,0.62)' }}>
              <Txt variant="caption" color="#F1F5F9" numberOfLines={1}>
                Photo: {photo.author}, {photo.licence}
              </Txt>
            </View>
          )}
        </View>
        <View style={{ flex: isLaptop ? 1 : undefined, minWidth: 0, gap: space[4] }}>
          <View style={{ gap: space[1] }}>
            <Txt variant="small" tone="muted">
              Stop {p.stop.order} of {p.stops.length}
            </Txt>
            <Txt variant="display" accessibilityRole="header" aria-level={2}>
              {p.stop.title}
            </Txt>
          </View>
          <View style={{ gap: space[1] }}>
            <Scrubber frac={frac} lines={p.lines.length} line={p.line} onSeek={p.seek} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="small" tone="muted">
                {fmtTime(done)}
              </Txt>
              <Txt variant="small" tone="muted">
                ~{fmtTime(total)}
              </Txt>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[6] }}>
            <IconButton label="Previous stop" onPress={p.prev}>
              <SkipBack size={28} color={colors.text} aria-hidden />
            </IconButton>
            <PlayButton playing={p.playing} onPress={p.toggle} size={72} />
            <IconButton label="Next stop" onPress={p.next} disabled={p.index + 1 >= p.stops.length}>
              <SkipForward size={28} color={colors.text} aria-hidden />
            </IconButton>
          </View>
          {p.voiceMissing && (
            <Txt variant="small" tone="muted" accessibilityLiveRegion="polite">
              Malayalam voice not available on this device. Subtitles still play.
            </Txt>
          )}
          <Disclosure title="Subtitles" hint={subs ? 'The sentence being read' : 'Hidden'} open={subs} onToggle={setSubs}>
            <View accessibilityLiveRegion="polite" style={{ minHeight: 64, gap: space[2], paddingHorizontal: space[3] }} {...({ dataSet: { selectable: 'true' } } as object)}>
              <Txt variant="h4" {...mlText(p.audioLang)}>
                {p.lines[p.line] ?? ''}
              </Txt>
              {p.lines[p.line + 1] && (
                <Txt tone="muted" {...mlText(p.audioLang)}>
                  {p.lines[p.line + 1]}
                </Txt>
              )}
            </View>
          </Disclosure>
        </View>
      </View>

      <View style={{ gap: space[3] }}>
        <SectionTitle>Stops</SectionTitle>
        <Card padded={false}>
          {p.stops.map((s, i) => {
            const on = i === p.index;
            return (
              <Pressable
                key={s.order}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${on ? 'Now playing: ' : 'Play '}stop ${s.order}, ${s.title}`}
                onPress={() => p.playWalk(i)}
                style={(st) => ({
                  minHeight: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[3],
                  paddingHorizontal: space[4],
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: colors.border,
                  backgroundColor: on ? colors.surfaceMuted : (st as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
                })}
              >
                <Txt variant="h4" color={on ? colors.text : colors.textMuted} style={{ width: 24, textAlign: 'center' }}>
                  {s.order}
                </Txt>
                <View style={{ width: 44, height: 44, borderRadius: radius.md, overflow: 'hidden' }}>
                  <StopCover attractionId={s.attractionId} photos={p.photos} size={44} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {s.title}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    {on ? (p.playing ? 'Playing' : 'Paused') : `~${fmtTime(p.stopSeconds(i))}`}
                  </Txt>
                </View>
                {on && <View aria-hidden style={{ width: 4, alignSelf: 'stretch', marginVertical: space[3], borderRadius: 2, backgroundColor: colors.text }} />}
              </Pressable>
            );
          })}
        </Card>
      </View>
    </View>
  );
}
