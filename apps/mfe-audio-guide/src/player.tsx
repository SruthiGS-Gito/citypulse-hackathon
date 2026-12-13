/**
 * The audio player lives above the routes (the shell mounts <AudioPlayerProvider> around the app),
 * so audio keeps playing while you move between pages. Screens and the mini player read it with
 * useAudioPlayer(). Other modules never import this one: the shell passes callbacks (e.g. Explore's
 * "Listen" calls player.listenTo(attractionId)).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { api, useRequest, useSettings, type Photo, type Walk } from '@citypulse/shared';
import { scriptSeconds, sentences, useReadAloud, type SpeechMode } from './speech';

export const WALK_ID = 'walk-museum-compound';
export const WALK_TITLE = 'Museum Compound Loop';
const cacheKey = (lang: string) => `citypulse:walk:${WALK_ID}:${lang}`;
const PROGRESS_KEY = 'citypulse:audio:progress';

export type WalkSource = 'network' | 'offline-copy';

function ls(): Storage | null {
  try {
    return Platform.OS === 'web' && typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Settings: forget "Continue listening" and the offline copy of the walk on this device. */
export function clearSavedAudio(): void {
  try {
    ls()?.removeItem(PROGRESS_KEY);
    ls()?.removeItem(cacheKey('en'));
    ls()?.removeItem(cacheKey('ml'));
  } catch {
    /* storage blocked: nothing was saved */
  }
}

/** Web: keep a copy of the walk text so it opens without a connection. Native: not yet. */
function saveCopy(walk: Walk, lang: string): boolean {
  try {
    ls()?.setItem(cacheKey(lang), JSON.stringify(walk));
    return !!ls();
  } catch {
    return false;
  }
}
function loadCopy(lang: string): Walk | null {
  try {
    const raw = ls()?.getItem(cacheKey(lang));
    return raw ? (JSON.parse(raw) as Walk) : null;
  } catch {
    return null;
  }
}

async function fetchWalk(lang: 'en' | 'ml', signal: AbortSignal): Promise<{ walk: Walk; source: WalkSource; saved: boolean }> {
  try {
    const walk = await api.walk(WALK_ID, lang, signal);
    return { walk, source: 'network', saved: saveCopy(walk, lang) };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    const copy = loadCopy(lang);
    if (copy) return { walk: copy, source: 'offline-copy', saved: true };
    throw e;
  }
}

export interface Progress {
  walkId: string;
  stop: number;
  updatedAt: number;
}
function loadProgress(): Progress | null {
  try {
    const raw = ls()?.getItem(PROGRESS_KEY);
    const p = raw ? (JSON.parse(raw) as Progress) : null;
    return p && typeof p.stop === 'number' ? p : null;
  } catch {
    return null;
  }
}

interface PlayerCtx {
  walk: ReturnType<typeof useRequest<{ walk: Walk; source: WalkSource; saved: boolean }>>;
  stops: Walk['stops'];
  title: string;
  photos: Photo[];
  index: number;
  stop: Walk['stops'][number] | undefined;
  lines: string[];
  line: number;
  playing: boolean;
  mode: SpeechMode;
  voiceName: string | null;
  /** language of the audio walk only (the app UI stays English) */
  audioLang: 'en' | 'ml';
  setAudioLang: (l: 'en' | 'ml') => void;
  /** Malayalam chosen but this device has no Malayalam voice */
  voiceMissing: boolean;
  /** has the visitor started anything this session? (shows the mini player) */
  active: boolean;
  progress: Progress | null;
  rate: number;
  setRate: (r: number) => void;
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  playWalk: (from?: number) => void;
  listenTo: (attractionId: string) => boolean;
  toggle: () => void;
  /** stop playback and hide the mini player */
  close: () => void;
  next: () => void;
  prev: () => void;
  seek: (i: number) => void;
  stopSeconds: (i: number) => number;
  totalSeconds: number;
}

const Ctx = createContext<PlayerCtx | null>(null);

export function AudioPlayerProvider({ children, photos = [] }: { children: ReactNode; photos?: Photo[] }) {
  const [settings, update] = useSettings();
  const walk = useRequest((s) => fetchWalk(settings.audioLang, s), [settings.audioLang]);
  const stops = useMemo(() => (walk.status === 'success' ? walk.data.walk.stops : []), [walk]);
  const [index, setIndex] = useState(() => loadProgress()?.stop ?? 0);
  const [active, setActive] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(() => loadProgress());
  const safeIndex = Math.min(index, Math.max(0, stops.length - 1));
  const stop = stops[safeIndex];
  const lines = useMemo(() => (stop ? sentences(stop.script) : []), [stop]);

  const onDone = useCallback(() => {
    if (safeIndex + 1 < stops.length) {
      setIndex(safeIndex + 1);
      return true;
    }
    return false;
  }, [safeIndex, stops.length]);
  const rd = useReadAloud(lines, `${stop?.attractionId ?? ''}:${safeIndex}`, onDone, {
    rate: settings.rate,
    voiceURI: settings.voiceURI,
    lang: settings.audioLang,
  });

  // remember where the visitor got to ("Continue listening")
  useEffect(() => {
    if (!active || !stop) return;
    const p = { walkId: WALK_ID, stop: safeIndex, updatedAt: Date.now() };
    setProgress(p);
    try {
      ls()?.setItem(PROGRESS_KEY, JSON.stringify(p));
    } catch {
      /* ignore */
    }
  }, [active, safeIndex, stop]);

  const go = (i: number) => {
    setActive(true);
    if (i === safeIndex) {
      if (rd.playing) rd.seek(0);
      else rd.play();
    } else {
      setIndex(i);
      rd.start();
    }
  };

  const value: PlayerCtx = {
    walk,
    stops,
    title: WALK_TITLE,
    photos,
    index: safeIndex,
    stop,
    lines,
    line: rd.line,
    playing: rd.playing,
    mode: rd.mode,
    voiceName: rd.voice?.name ?? null,
    audioLang: settings.audioLang,
    setAudioLang: (l) => update({ audioLang: l }),
    voiceMissing: settings.audioLang === 'ml' && !rd.voice,
    active,
    progress,
    rate: settings.rate,
    setRate: (r) => {
      update({ rate: r });
      setTimeout(rd.restartLine, 0);
    },
    expanded,
    setExpanded,
    playWalk: (from = 0) => go(from),
    listenTo: (aid) => {
      const i = stops.findIndex((s) => s.attractionId === aid);
      if (i < 0) return false;
      go(i);
      return true;
    },
    toggle: () => {
      setActive(true);
      if (rd.playing) rd.pause();
      else rd.play();
    },
    close: () => {
      if (rd.playing) rd.pause();
      setExpanded(false);
      setActive(false);
    },
    next: () => safeIndex + 1 < stops.length && go(safeIndex + 1),
    prev: () => (safeIndex > 0 ? go(safeIndex - 1) : rd.seek(0)),
    seek: rd.seek,
    stopSeconds: (i) => (stops[i] ? scriptSeconds(stops[i].script, settings.rate) : 0),
    totalSeconds: stops.reduce((t, s) => t + scriptSeconds(s.script, settings.rate), 0),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAudioPlayer(): PlayerCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAudioPlayer must be used inside <AudioPlayerProvider>');
  return v;
}

/** Optional variant for places that may render outside the provider. */
export function useAudioPlayerMaybe(): PlayerCtx | null {
  return useContext(Ctx);
}

export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
