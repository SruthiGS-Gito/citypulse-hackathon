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

/**
 * Web-only global rules from docs/DESIGN.md: focus ring, selection, link underlines, thin themed
 * scrollbars, 150-200 ms transitions, reduced motion, and a body that never scrolls (each screen
 * has ONE scroll area, the main content).
 */
function GlobalStyles() {
  const { colors } = useTheme();
  if (Platform.OS !== 'web') return null;
  const css = `
    html, body, #root { height: 100%; overflow: hidden; }
    body { -webkit-tap-highlight-color: transparent; }
    /* Non-text chrome is not selectable; reading pages, popovers and form fields are. */
    body, body * { -webkit-user-select: none; user-select: none; }
    input, textarea, [data-selectable="true"], [data-selectable="true"] * { -webkit-user-select: text; user-select: text; }
    /* Links: no underline until hover or keyboard focus. */
    a, [role="link"], [role="link"] * { text-decoration-line: none !important; }
    a:hover, a:focus-visible, [role="link"]:hover, [role="link"]:focus-visible,
    a:hover *, [role="link"]:hover *, [role="link"]:focus-visible * { text-decoration-line: underline !important; }
    [data-nounderline="true"]:hover, [data-nounderline="true"]:hover * { text-decoration-line: none !important; }
    /* Focus: one visible ring everywhere. */
    :focus { outline: none; }
    :focus-visible, [role="button"]:focus-visible, [role="link"]:focus-visible, [role="tab"]:focus-visible,
    [role="radio"]:focus-visible, [role="menuitem"]:focus-visible, a:focus-visible {
      outline: 3px solid ${colors.focusRing} !important; outline-offset: 2px !important;
    }
    /* A text input shows the ring on its field box (its parent), not twice. */
    div:has(> input:focus-visible) > input:focus-visible { outline: none !important; }
    div:has(> input:focus-visible) { outline: 3px solid ${colors.focusRing}; outline-offset: 2px; }
    /* Thin themed scrollbars. */
    * { scrollbar-width: thin; scrollbar-color: ${colors.borderStrong} transparent; }
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-thumb { background: ${colors.borderStrong}; border-radius: 8px; }
    ::-webkit-scrollbar-track { background: transparent; }
    /* Motion: hover 150 ms, sidebar / popovers 200 ms. */
    [role="button"], [role="link"], [role="tab"], [role="radio"], [role="menuitem"], a {
      transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, opacity 150ms ease;
    }
    [data-sidebar="true"] { transition: width 200ms ease; }
    [data-fade="true"] { transition: opacity 800ms ease; }
    [data-popover="true"], [role="menu"] { animation: cp-pop 150ms ease; }
    [data-route="true"] { animation: cp-fade 200ms ease; }
    @keyframes cp-pop { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    @keyframes cp-fade { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
    }
  `;
  return createElement('style', { dangerouslySetInnerHTML: { __html: css } });
}

/** Public pages (/, /help, /privacy, /terms, /about) render their own header and footer;
 * everything under /app gets the app shell from app/app/_layout.tsx. */
function Themed() {
  const { name } = useTheme();
  return (
    <>
      <GlobalStyles />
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
