import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useSettings, type Appearance } from './settings';
import { theme, type ThemeColors, type ThemeName } from './tokens/colors';

interface ThemeCtx {
  name: ThemeName;
  colors: ThemeColors;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
  /** flips between light and dark (leaves "System") */
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

/** Appearance comes from Settings (System, Light, Dark; default Dark) and is remembered. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, update] = useSettings();
  const system = useColorScheme();
  const appearance = settings.appearance;
  const name: ThemeName = appearance === 'system' ? (system === 'light' ? 'light' : 'dark') : appearance;
  const value = useMemo<ThemeCtx>(
    () => ({
      name,
      colors: theme[name],
      appearance,
      setAppearance: (a) => update({ appearance: a }),
      toggle: () => update({ appearance: name === 'dark' ? 'light' : 'dark' }),
    }),
    [name, appearance, update],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used inside <ThemeProvider>');
  return v;
}
