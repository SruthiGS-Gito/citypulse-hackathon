import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createElement } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@citypulse/shared';

/** Web: one visible keyboard focus ring for every control (React Native Web removes the default). */
function FocusRing() {
  const { colors } = useTheme();
  if (Platform.OS !== 'web') return null;
  const css = `
    :focus { outline: none; }
    :focus-visible, [role="button"]:focus-visible, [role="link"]:focus-visible, [role="tab"]:focus-visible, a:focus-visible {
      outline: 3px solid ${colors.focusRing} !important; outline-offset: 2px !important; border-radius: 12px;
    }
    div:has(> input:focus-visible) { outline: 3px solid ${colors.focusRing}; outline-offset: 2px; }
  `;
  return createElement('style', { dangerouslySetInnerHTML: { __html: css } });
}

/** Public pages (/, /help, /privacy, /terms, /about) render their own header and footer;
 * everything under /app gets the app shell from app/app/_layout.tsx. */
function Themed() {
  const { name } = useTheme();
  return (
    <>
      <FocusRing />
      <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
      <Slot />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  // If fonts fail to load we still render (system fallback) rather than a blank screen.
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Themed />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
