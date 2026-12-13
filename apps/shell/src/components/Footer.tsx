import { useRouter, type Href } from 'expo-router';
import { ArrowUp } from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';
import { brand, layout, space, touch, Txt, useBreakpoint, useTheme } from '@citypulse/shared';

const COLUMNS: { title: string; links: [string, Href][] }[] = [
  {
    title: 'Explore',
    links: [
      ['Home', '/app'],
      ['Explore', '/app/explore'],
      ['CrowdPulse', '/app/crowdpulse'],
      ['Audio', '/app/audio'],
      ['Pass', '/app/pass'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['Help center', '/help'],
      ['Privacy', '/privacy'],
      ['Terms', '/terms'],
    ],
  },
  {
    title: 'About',
    links: [
      ['About', '/about'],
      ['Credits', '/credits'],
    ],
  },
];

/** Scroll the screen's one scroll area (data-scroll="main") back to the top. Web only. */
function backToTop() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  document.querySelectorAll('[data-scroll="main"]').forEach((el) => el.scrollTo({ top: 0, behavior: 'smooth' }));
}

/**
 * THE footer. The app shell gives it to <Page> (after the scrolling content) and the public
 * pages use it too, so every page has the same one. Pages never render their own footer.
 */
export function SiteFooter() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isLaptop } = useBreakpoint();
  return (
    <View role="contentinfo" style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to top"
        onPress={backToTop}
        style={(s) => ({
          height: touch.min + 4,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[2],
          backgroundColor: (s as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        })}
      >
        <ArrowUp size={16} color={colors.textMuted} aria-hidden />
        <Txt variant="small" tone="muted">
          Back to top
        </Txt>
      </Pressable>

      <View
        style={{
          width: '100%',
          maxWidth: layout.maxContentWidth,
          alignSelf: 'center',
          paddingHorizontal: isLaptop ? space[6] : space[4],
          paddingVertical: space[6],
          flexDirection: 'row',
          flexWrap: 'wrap',
          rowGap: space[6],
        }}
      >
        {COLUMNS.map((c) => (
          <View key={c.title} style={{ width: isLaptop ? '25%' : '50%', gap: space[1], paddingRight: space[4] }}>
            <Txt variant="bodyStrong" accessibilityRole="header">
              {c.title}
            </Txt>
            {c.links.map(([label, href]) => (
              <Pressable key={label} accessibilityRole="link" onPress={() => router.navigate(href)} style={{ minHeight: touch.min - 8, justifyContent: 'center', alignSelf: 'flex-start' }}>
                <Txt variant="small" tone="muted">
                  {label}
                </Txt>
              </Pressable>
            ))}
          </View>
        ))}
        <View style={{ width: isLaptop ? '25%' : '100%', gap: space[1] }}>
          <Txt variant="bodyStrong" accessibilityRole="header">
            App
          </Txt>
          <Txt variant="small" tone="muted">
            Demo data: crowd levels in this demo come from simulated gate scans.
          </Txt>
        </View>
      </View>

      <View style={{ minHeight: layout.footerHeight, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[4], borderTopWidth: 1, borderTopColor: colors.border }}>
        <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
          {brand.appName} · demo, not an official service
        </Txt>
      </View>
    </View>
  );
}
