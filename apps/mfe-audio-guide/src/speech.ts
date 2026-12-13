/**
 * Read-aloud for the audio walk using the browser's SpeechSynthesis API (no install).
 *
 * Each sentence is its own utterance, so the subtitle highlight follows the voice exactly, with a
 * short pause between sentences. Where speech isn't available (native app, or a browser without
 * voices) it falls back to a timed read-along at ~150 words a minute, and says so.
 *
 * Voice choice: the visitor's pick from Settings if the device has it; otherwise the best-ranked
 * English voice: names with Natural / Neural / Online / Google first, then en-IN, en-GB, en-US.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export const WORDS_PER_SEC = 2.5;
export const SENTENCE_GAP_MS = 280;
export const RATES = [0.8, 0.9, 1, 1.1, 1.25] as const;

/** Split a script into sentences, keeping the punctuation. */
export function sentences(script: string): string[] {
  return (script.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
}

export const sentenceSeconds = (s: string, rate = 1) => Math.max(1.5, s.split(/\s+/).length / WORDS_PER_SEC / rate);
export const scriptSeconds = (script: string, rate = 1) =>
  sentences(script).reduce((t, l) => t + sentenceSeconds(l, rate) + SENTENCE_GAP_MS / 1000, 0);

export function synth(): SpeechSynthesis | null {
  return Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService?: boolean;
}

const NATURAL = /natural|neural|online/i;
const LANG_RANK: Record<string, number> = { 'en-in': 3, 'en-gb': 2, 'en-us': 1 };

/**
 * Higher is better; English voices only (others score -1). Indian English first; within that a
 * voice named Natural / Online, then Microsoft Heera, then the rest. Google voices (network) next.
 */
export function voiceScore(v: VoiceLike): number {
  const lang = v.lang.replace('_', '-').toLowerCase();
  if (!lang.startsWith('en')) return -1;
  return (lang === 'en-in' ? 50 : 0) + (NATURAL.test(v.name) ? 20 : 0) + (/heera/i.test(v.name) ? 10 : 0) + (/google/i.test(v.name) ? 5 : 0) + (LANG_RANK[lang] ?? 0);
}

/** The short voice list in the player: the best three English voices, best first. */
export function topVoices<V extends VoiceLike>(voices: V[], n = 3): V[] {
  return voices
    .filter((v) => voiceScore(v) >= 0)
    .sort((a, b) => voiceScore(b) - voiceScore(a))
    .slice(0, n);
}

export function bestVoice<V extends VoiceLike>(voices: V[], preferredURI: string | null): V | null {
  if (preferredURI) {
    const chosen = voices.find((v) => v.voiceURI === preferredURI);
    if (chosen) return chosen;
  }
  let best: V | null = null;
  for (const v of voices) if (voiceScore(v) >= 0 && (!best || voiceScore(v) > voiceScore(best))) best = v;
  return best;
}

/** Device voices (they load asynchronously in most browsers). */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => synth()?.getVoices() ?? []);
  useEffect(() => {
    const s = synth();
    if (!s) return;
    const load = () => setVoices(s.getVoices());
    load();
    s.addEventListener?.('voiceschanged', load);
    return () => s.removeEventListener?.('voiceschanged', load);
  }, []);
  return voices;
}

export const hasVoiceFor = (voices: VoiceLike[], lang: string) =>
  voices.some((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));

export type SpeechMode = 'voice' | 'timed';

/**
 * Plays `lines` (one stop's sentences). After the last sentence `onDone` is called; it returns
 * true if it moved on to another stop, and playback continues there. A `key` change (new stop)
 * restarts from sentence 0, still playing if we were.
 */
/** A Malayalam voice on this device: ml-IN first, then any ml-*. */
export function malayalamVoice<V extends VoiceLike>(voices: V[]): V | null {
  const norm = (v: V) => v.lang.replace('_', '-').toLowerCase();
  return voices.find((v) => norm(v) === 'ml-in') ?? voices.find((v) => norm(v).startsWith('ml')) ?? null;
}

export function useReadAloud(lines: string[], key: string, onDone: () => boolean, opts: { rate: number; voiceURI: string | null; lang?: 'en' | 'ml' }) {
  const s = synth();
  const voices = useVoices();
  const ml = opts.lang === 'ml';
  const voice = ml ? malayalamVoice(voices) : bestVoice(voices, opts.voiceURI);
  // Malayalam with no Malayalam voice: subtitles advance on a timer instead of a wrong-language voice
  const mode: SpeechMode = s && (!ml || voice) ? 'voice' : 'timed';
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState(0);
  const gen = useRef(0); // bumps on every stop/cancel, so stale events are ignored
  const done = useRef(onDone);
  done.current = onDone;
  const paused = useRef(false);
  const cfg = useRef({ rate: opts.rate, voice });
  cfg.current = { rate: opts.rate, voice };

  const speakFrom = useCallback(
    (i: number) => {
      if (!s) return;
      const my = ++gen.current;
      s.cancel();
      const say = (n: number) => {
        if (my !== gen.current) return;
        if (n >= lines.length) {
          if (!done.current()) setPlaying(false);
          return;
        }
        const u = new SpeechSynthesisUtterance(lines[n]);
        const v = cfg.current.voice;
        u.lang = v?.lang ?? (ml ? 'ml-IN' : 'en-IN');
        if (v) u.voice = v;
        u.rate = cfg.current.rate;
        u.onstart = () => my === gen.current && setLine(n);
        u.onend = () => setTimeout(() => say(n + 1), SENTENCE_GAP_MS);
        u.onerror = (e) => {
          if (my === gen.current && e.error !== 'interrupted' && e.error !== 'canceled') setPlaying(false);
        };
        s.speak(u);
      };
      setLine(i);
      say(i);
    },
    [s, lines],
  );

  useEffect(() => {
    setLine(0);
    paused.current = false;
  }, [key]);

  // timed fallback: advance one sentence after its estimated duration
  useEffect(() => {
    if (mode !== 'timed' || !playing) return;
    const t = setTimeout(
      () => {
        if (line + 1 < lines.length) setLine(line + 1);
        else if (!done.current()) setPlaying(false);
      },
      sentenceSeconds(lines[line] ?? '', opts.rate) * 1000 + SENTENCE_GAP_MS,
    );
    return () => clearTimeout(t);
  }, [mode, playing, line, lines, opts.rate]);

  // stop speaking when the player goes away (the provider lives for the whole app session)
  useEffect(
    () => () => {
      gen.current++;
      s?.cancel();
    },
    [s],
  );

  const playingRef = useRef(playing);
  playingRef.current = playing;
  // when the stop changes while playing (Next, Listen, auto-advance), start the new stop
  useEffect(() => {
    if (s && playingRef.current) speakFrom(0);
  }, [key, speakFrom, s]);

  const play = () => {
    setPlaying(true);
    if (!s) return;
    if (paused.current && s.paused) {
      paused.current = false;
      s.resume();
    } else speakFrom(line);
  };
  const pause = () => {
    setPlaying(false);
    if (s?.speaking) {
      s.pause();
      paused.current = true;
    }
  };
  /** jump to a sentence (tap on a subtitle) */
  const seek = (i: number) => {
    paused.current = false;
    setLine(i);
    if (s) {
      if (playingRef.current) speakFrom(i);
      else {
        gen.current++;
        s.cancel();
      }
    }
  };
  /**
   * A new voice or speed applies at once without pausing: cancel and say the current sentence
   * again with the new settings (progress is kept). If paused, the next Play starts fresh.
   */
  const lineRef = useRef(line);
  lineRef.current = line;
  const voiceId = voice?.voiceURI ?? '';
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!s) return;
    if (playingRef.current) speakFrom(lineRef.current);
    else if (paused.current) {
      paused.current = false;
      gen.current++;
      s.cancel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceId, opts.rate]);
  const restartLine = () => {
    if (s && playingRef.current) speakFrom(lineRef.current);
  };
  /** start playing (used when another screen queues a stop) */
  const start = () => {
    paused.current = false;
    setPlaying(true);
  };
  return { mode, playing, line, play, pause, seek, restartLine, start, voice, voices };
}

/** Settings "Preview": one short sentence in the chosen voice and speed. Web only. */
export function previewVoice(voices: SpeechSynthesisVoice[], voiceURI: string | null, rate: number): boolean {
  const s = synth();
  if (!s) return false;
  s.cancel();
  const u = new SpeechSynthesisUtterance('Welcome to the Napier Museum. Take your time in the first gallery.');
  const v = bestVoice(voices, voiceURI);
  if (v) {
    u.voice = v;
    u.lang = v.lang;
  }
  u.rate = rate;
  s.speak(u);
  return true;
}
