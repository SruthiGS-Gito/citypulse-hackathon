/**
 * App settings, kept on this device only (web: localStorage; native: for this session — no
 * storage package is installed). Nothing here is sent to the server.
 */
import { useEffect, useState } from 'react';

export type Appearance = 'system' | 'light' | 'dark';
export type Language = 'en' | 'ml';

export interface Settings {
  appearance: Appearance;
  language: Language;
  /** SpeechSynthesis voice URI chosen by the visitor; null = pick the best automatically */
  voiceURI: string | null;
  /** speech rate, 0.8–1.25 */
  rate: number;
  /** audio walk language (only the audio, not the app); Hindi is not offered */
  audioLang: 'en' | 'ml';
  sidebarCollapsed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  appearance: 'dark',
  language: 'en',
  voiceURI: null,
  rate: 0.95,
  audioLang: 'en',
  sidebarCollapsed: true, // icon rail by default (DESIGN.md)
};

const KEY = 'citypulse.settings.v1';

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  const rate = typeof r.rate === 'number' && r.rate >= 0.8 && r.rate <= 1.25 ? r.rate : DEFAULT_SETTINGS.rate;
  return {
    appearance: r.appearance === 'system' || r.appearance === 'light' || r.appearance === 'dark' ? r.appearance : DEFAULT_SETTINGS.appearance,
    language: r.language === 'ml' ? 'ml' : 'en',
    voiceURI: typeof r.voiceURI === 'string' && r.voiceURI.length < 300 ? r.voiceURI : null,
    rate,
    audioLang: r.audioLang === 'ml' ? 'ml' : 'en',
    sidebarCollapsed: r.sidebarCollapsed === true,
  };
}

function read(): Settings {
  try {
    const s = storage()?.getItem(KEY);
    return s ? sanitizeSettings(JSON.parse(s)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: Settings = read();
const listeners = new Set<(s: Settings) => void>();

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>): void {
  current = sanitizeSettings({ ...current, ...patch });
  try {
    storage()?.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode / quota: keep for this session */
  }
  listeners.forEach((l) => l(current));
}

export function resetSettings(): void {
  updateSettings(DEFAULT_SETTINGS);
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [s, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    set(current);
    return () => {
      listeners.delete(set);
    };
  }, []);
  return [s, updateSettings];
}
