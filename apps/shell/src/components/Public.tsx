import { useRouter, type Href } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, Button, layout, space, touch, Txt, useBreakpoint, useTheme } from '@citypulse/shared';
import { Logo, ThemeToggle } from './AppShell';

export function TextLink({ label, href, onPress }: { label: string; href?: Href; onPress?: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress ?? (() => href && router.navigate(href))}
      style={{ minHeight: touch.min, justifyContent: 'center', paddingHorizontal: space[2] }}
    >
      <Txt variant="bodyStrong" color={colors.text} style={{ textDecorationLine: 'underline' }}>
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
  const { isLaptop, width } = useBreakpoint();
  return (
    <View
      role="banner"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[3],
        paddingHorizontal: space[4],
        paddingVertical: space[2],
        borderBottomWidth: 1,
        borderBottomColor: colors.glassBorder,
      }}
    >
      <Pressable accessibilityRole="link" accessibilityLabel="CityPulse home" onPress={() => router.navigate('/')} style={{ minHeight: touch.min, justifyContent: 'center' }}>
        <Logo compact />
      </Pressable>
      <View role="navigation" accessibilityLabel="Site" style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
        {isLaptop && <TextLink label="Help center" href="/help" />}
        {isLaptop && <TextLink label="About" href="/about" />}
        <ThemeToggle compact />
        <Button label={width < 430 ? 'Open app' : 'Open CityPulse'} accessibilityLabel="Open CityPulse" onPress={() => router.navigate('/app')} />
      </View>
    </View>
  );
}

export function SiteFooter() {
  const { colors } = useTheme();
  return (
    <View
      role="contentinfo"
      style={{ borderTopWidth: 1, borderTopColor: colors.glassBorder, paddingHorizontal: space[4], paddingVertical: space[6], gap: space[3] }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
        <TextLink label="Help center" href="/help" />
        <TextLink label="Privacy" href="/privacy" />
        <TextLink label="Terms" href="/terms" />
        <TextLink label="Data sources and credits" href="/about" />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3], alignItems: 'center' }}>
        <DemoDataChip />
        <Txt variant="small" tone="muted">
          {brand.appName} {brand.version} · {brand.city} · a hackathon demo, not an official service
        </Txt>
      </View>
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
        <View role="main" style={{ flexGrow: 1, width: '100%', maxWidth: wide ? layout.maxContentWidth : 760, alignSelf: 'center', padding: space[4], gap: space[6] }}>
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
