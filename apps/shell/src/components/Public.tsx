import { useRouter, type Href } from 'expo-router';
import { CircleHelp, Sparkles } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, Button, IconButton, layout, space, touch, Txt, useBreakpoint, useTheme } from '@citypulse/shared';
import { Logo, ThemeToggle } from './AppShell';

export function TextLink({ label, href, onPress, subtle = false }: { label: string; href?: Href; onPress?: () => void; subtle?: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress ?? (() => href && router.navigate(href))}
      style={{ minHeight: touch.min, justifyContent: 'center', paddingHorizontal: space[2] }}
    >
      <Txt variant={subtle ? 'small' : 'bodyStrong'} color={subtle ? colors.textMuted : colors.accent}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Small honesty chip used on public pages. */
export function DemoDataChip() {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel="Simulated data in this demo"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[1],
        alignSelf: 'flex-start',
        paddingHorizontal: space[2],
        paddingVertical: space[1],
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        backgroundColor: colors.simulatedChipBg,
      }}
    >
      <Sparkles size={12} color={colors.simulatedChipText} aria-hidden />
      <Txt variant="small" color={colors.simulatedChipText}>
        Simulated data in this demo
      </Txt>
    </View>
  );
}

function PublicHeader() {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useBreakpoint();
  return (
    <View
      role="banner"
      style={{
        height: layout.barHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        paddingHorizontal: space[4],
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <Pressable accessibilityRole="link" accessibilityLabel="CityPulse home" onPress={() => router.navigate('/')} style={{ height: touch.min, justifyContent: 'center' }} {...({ dataSet: { nounderline: 'true' } } as object)}>
        <Logo compact />
      </Pressable>
      <View style={{ flex: 1 }} />
      <IconButton label="Help center" onPress={() => router.navigate('/help')}>
        <CircleHelp size={20} color={colors.text} aria-hidden />
      </IconButton>
      <ThemeToggle />
      <Button label={width < 430 ? 'Open app' : 'Open CityPulse'} accessibilityLabel="Open CityPulse" onPress={() => router.navigate('/app')} />
    </View>
  );
}

/** Slim footer for public pages (same links and line as the app footer). */
export function SiteFooter() {
  const { colors } = useTheme();
  return (
    <View
      role="contentinfo"
      style={{ minHeight: layout.footerHeight, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: space[4], paddingHorizontal: space[4], paddingVertical: space[2], borderTopWidth: 1, borderTopColor: colors.border }}
    >
      <TextLink subtle label="Help" href="/help" />
      <TextLink subtle label="Privacy" href="/privacy" />
      <TextLink subtle label="Terms" href="/terms" />
      <TextLink subtle label="Credits" href="/about" />
      <Txt variant="small" tone="subtle">
        {brand.appName} {brand.version} · CityPulse demo, not an official service. Crowd data is simulated.
      </Txt>
    </View>
  );
}

/** Public page frame: header, centred readable column, footer. */
export function PublicPage({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <PublicHeader />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View
          role="main"
          {...({ dataSet: { selectable: 'true' } } as object)}
          style={{ flexGrow: 1, width: '100%', maxWidth: wide ? layout.maxContentWidth : layout.textMax + space[8], alignSelf: 'center', padding: space[4], paddingBottom: space[12], gap: space[6] }}
        >
          {children}
        </View>
        <SiteFooter />
      </ScrollView>
    </View>
  );
}

/** Simple text page: title, intro and sections. */
export function TextPage({ title, intro, sections }: { title: string; intro?: string; sections: { heading: string; body: ReactNode }[] }) {
  return (
    <PublicPage>
      <View style={{ gap: space[2], paddingTop: space[4] }}>
        <Txt variant="display" accessibilityRole="header">
          {title}
        </Txt>
        {intro && <Txt tone="muted">{intro}</Txt>}
      </View>
      {sections.map((s) => (
        <View key={s.heading} style={{ gap: space[2] }}>
          <Txt variant="h3" accessibilityRole="header">
            {s.heading}
          </Txt>
          {typeof s.body === 'string' ? <Txt>{s.body}</Txt> : s.body}
        </View>
      ))}
    </PublicPage>
  );
}
