import { useRouter } from 'expo-router';
import { Activity, ArrowRight, CircleHelp, Moon, Pause, Play, Sun } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CoverPhoto, IconButton, radius, space, touch, Txt, useBreakpoint, useTheme, type Photo } from '@citypulse/shared';
import { PHOTOS } from '../photos';

const INTERVAL_MS = 5000;
const WHITE = '#FFFFFF';
const SOFT = '#E5E7EB';

/** One landscape cover per place, in the order of photos.ts. */
function slides(): Photo[] {
  const seen = new Set<string>();
  return PHOTOS.filter((p) => {
    if (p.width < p.height || seen.has(p.attractionId)) return false;
    seen.add(p.attractionId);
    return true;
  });
}

const prefersReducedMotion = () =>
  Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Landing page "/": a full-screen photo carousel (crossfade every 5 s, paused on hover, focus or the
 * pause button, and off under reduced motion), one headline, one subline, ONE button "Get started"
 * that opens the app as Guest. Minimal navbar and slim footer. No cards, nothing below the fold.
 */
export default function Landing() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isLaptop, width } = useBreakpoint();
  const { name, toggle } = useTheme();
  const list = useMemo(slides, []);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [paused, setPaused] = useState(prefersReducedMotion);
  // Only mount photos that have been shown or are next, so the page doesn't load every image at once.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0, 1]));

  const go = (i: number) => {
    const n = (i + list.length) % list.length;
    setIndex(n);
    setMounted((m) => new Set(m).add(n).add((n + 1) % list.length));
  };

  useEffect(() => {
    if (paused || hovered || list.length < 2) return;
    const t = setTimeout(() => go(index + 1), INTERVAL_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, hovered, list.length]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const current = list[index];
  const hoverProps = Platform.OS === 'web' ? ({ onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) } as object) : {};
  const headlineSize = isLaptop ? 40 : 28;

  return (
    <View style={{ flex: 1, backgroundColor: '#070E20', overflow: 'hidden' }}>
      {/* Carousel */}
      <View
        role="region"
        aria-roledescription="carousel"
        accessibilityLabel="Photos of places in Thiruvananthapuram"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        {...hoverProps}
      >
        {list.map((p, i) => (
          <View
            key={p.pageUrl}
            aria-hidden={i !== index}
            {...({ dataSet: { fade: 'true' } } as object)}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: i === index ? 1 : 0 }}
          >
            {mounted.has(i) && <CoverPhoto photo={p} height="100%" />}
          </View>
        ))}
        <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="landing-shade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#070E20" stopOpacity="0.55" />
                <Stop offset="0.35" stopColor="#070E20" stopOpacity="0.25" />
                <Stop offset="0.65" stopColor="#070E20" stopOpacity="0.6" />
                <Stop offset="1" stopColor="#070E20" stopOpacity="0.92" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#landing-shade)" />
          </Svg>
        </View>
      </View>

      {/* Navbar: logo left, Help and theme right */}
      <View
        role="banner"
        style={{ height: 64, marginTop: insets.top, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: isLaptop ? space[8] : space[4] }}
      >
        <View style={{ flex: 1 }}>
          <LogoOnPhoto />
        </View>
        <IconButton label="Help center" onPress={() => router.navigate('/help')}>
          <CircleHelp size={20} color={WHITE} aria-hidden />
        </IconButton>
        <IconButton label={name === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onPress={toggle}>
          {name === 'light' ? <Moon size={20} color={WHITE} aria-hidden /> : <Sun size={20} color={WHITE} aria-hidden />}
        </IconButton>
      </View>

      {/* Headline, subline, one button */}
      <View role="main" style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: isLaptop ? space[16] : space[4], paddingBottom: space[8] }}>
        <View style={{ maxWidth: 680, gap: space[4] }}>
          <Txt
            variant="display"
            accessibilityRole="header"
            aria-level={1}
            color={WHITE}
            style={{ fontSize: headlineSize, lineHeight: Math.round(headlineSize * 1.2) }}
          >
            See how busy the museums are before you go.
          </Txt>
          <Txt color={SOFT} style={{ fontSize: isLaptop ? 20 : 16, lineHeight: isLaptop ? 30 : 24 }}>
            Thiruvananthapuram&apos;s museums, palaces and gardens: pick a quieter place or time, book a timed
            entry and take the audio walk.
          </Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Get started: open CityPulse as a guest"
            onPress={() => router.navigate('/app')}
            style={(s) => ({
              alignSelf: 'flex-start',
              height: 52,
              paddingHorizontal: space[6],
              borderRadius: radius.control,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space[2],
              backgroundColor: (s as { hovered?: boolean }).hovered ? '#E5E7EB' : WHITE,
            })}
          >
            <Txt variant="h4" color="#0A1328">
              Get started
            </Txt>
            <ArrowRight size={18} color="#0A1328" aria-hidden />
          </Pressable>
          <Txt variant="small" color={SOFT}>
            No sign-in. You start as a guest.
          </Txt>
        </View>
      </View>

      {/* Dots, pause, and the photo credit (bottom-right) */}
      <View
        style={{
          flexDirection: width < 640 ? 'column' : 'row',
          alignItems: width < 640 ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          gap: space[2],
          paddingHorizontal: isLaptop ? space[16] : space[4],
          paddingBottom: space[2],
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityLabel="Choose a photo">
          <IconButton label={paused ? 'Play slideshow' : 'Pause slideshow'} onPress={() => setPaused((v) => !v)} pressed={paused}>
            {paused ? <Play size={18} color={WHITE} aria-hidden /> : <Pause size={18} color={WHITE} aria-hidden />}
          </IconButton>
          {list.map((p, i) => (
            <Pressable
              key={p.pageUrl}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${i + 1} of ${list.length}`}
              accessibilityState={{ selected: i === index }}
              onPress={() => go(i)}
              style={{ width: 28, height: touch.min, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: i === index ? 18 : 8, height: 8, borderRadius: 4, backgroundColor: i === index ? WHITE : 'rgba(255,255,255,0.55)' }} />
            </Pressable>
          ))}
        </View>
        {current && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Photo: ${current.author}, ${current.licence}, Wikimedia Commons. Opens the file page.`}
            onPress={() => Linking.openURL(current.pageUrl)}
            style={{ minHeight: touch.min, justifyContent: 'center', maxWidth: 420 }}
          >
            <Txt variant="small" color={SOFT} numberOfLines={1} accessibilityLiveRegion="polite">
              Photo: {current.author}, {current.licence}
            </Txt>
          </Pressable>
        )}
      </View>

      {/* Slim footer */}
      <View
        role="contentinfo"
        style={{
          minHeight: 48,
          marginBottom: insets.bottom,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: space[4],
          paddingHorizontal: isLaptop ? space[16] : space[4],
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.18)',
        }}
      >
        {(
          [
            ['Help', '/help'],
            ['Privacy', '/privacy'],
            ['Terms', '/terms'],
            ['Credits', '/about'],
          ] as const
        ).map(([label, href]) => (
          <Pressable key={href + label} accessibilityRole="link" onPress={() => router.navigate(href)} style={{ height: touch.min, justifyContent: 'center' }}>
            <Txt variant="small" color={SOFT}>
              {label}
            </Txt>
          </Pressable>
        ))}
        <Txt variant="small" color={SOFT} style={{ paddingVertical: space[2] }}>
          CityPulse demo, not an official service. Crowd data is simulated.
        </Txt>
      </View>
    </View>
  );
}

/** The logo in white, for use on the photo. */
function LogoOnPhoto() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }} accessible accessibilityLabel="CityPulse">
      <Activity size={28} color={WHITE} strokeWidth={2.5} aria-hidden />
      <Txt variant="h3" color={WHITE} style={{ fontSize: 20 }}>
        CityPulse
      </Txt>
    </View>
  );
}
