import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { theme, type ThemeColors, type ThemeName } from './tokens/colors';

interface ThemeCtx {
  name: ThemeName;
  colors: ThemeColors;
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

/** Starts from the device setting; the toggle overrides it for this session. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [override, setOverride] = useState<ThemeName | null>(null);
  const name: ThemeName = override ?? (system === 'dark' ? 'dark' : 'light');
  const value = useMemo<ThemeCtx>(
    () => ({
      name,
      colors: theme[name],
      toggle: () => setOverride(name === 'dark' ? 'light' : 'dark'),
    }),
    [name],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used inside <ThemeProvider>');
  return v;
}
