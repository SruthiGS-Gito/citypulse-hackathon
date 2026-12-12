import { usePathname, useRouter } from 'expo-router';
import { Moon, Sun } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  brand,
  layout,
  radius,
  SimulatedChip,
  space,
  touch,
  Txt,
  useBreakpoint,
  useTheme,
} from '@citypulse/shared';
import { isActive, NAV, type NavItem } from '../nav';

/** Laptop (>= 768 px): left sidebar. Phone: top bar + bottom tab bar with the 4 visitor tabs. */
export function AppShell({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { isLaptop, isWide } = useBreakpoint();
  const insets = useSafeAreaInsets();

  if (isLaptop) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
        <Sidebar width={isWide ? layout.sidebarWidth.lg : layout.sidebarWidth.md} />
        <View role="main" style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flex: 1, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', padding: space[4] }}>
            {children}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <PhoneTopBar />
      <View role="main" style={{ flex: 1 }}>
        {children}
      </View>
      <BottomTabs bottomInset={insets.bottom} />
    </View>
  );
}

function Logo({ size }: { size: number }) {
  const { colors } = useTheme();
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 3,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt variant="h3" color={colors.onPrimaryAccent} style={{ fontSize: size * 0.5, lineHeight: size * 0.6 }}>
        {brand.logoLetter}
      </Txt>
    </View>
  );
}

function ThemeToggle({ compact }: { compact?: boolean }) {
  const { colors, name, toggle } = useTheme();
  const toDark = name === 'light';
  const Icon = toDark ? Moon : Sun;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={toDark ? 'Switch to dark mode' : 'Switch to light mode'}
      onPress={toggle}
      style={{
        minHeight: touch.min,
        minWidth: touch.min,
        paddingHorizontal: space[3],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space[2],
      }}
    >
      <Icon size={16} color={toDark ? colors.text : colors.cta} />
      {!compact && <Txt variant="small">{toDark ? 'Dark' : 'Light'} mode</Txt>}
    </Pressable>
  );
}

function SidebarItem({ item }: { item: NavItem }) {
  const { colors } = useTheme();
  const router = useRouter();
  const active = isActive(usePathname(), item.href);
  const activeBg = item.group === 'demo' ? colors.demo : colors.primary;
  const Icon = item.icon;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
      aria-current={active ? 'page' : undefined}
      onPress={() => router.navigate(item.href)}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return {
        minHeight: touch.comfortable,
        paddingHorizontal: space[4],
        borderRadius: radius.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: active ? activeBg : hovered ? colors.surfaceMuted : 'transparent',
        };
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3.5] }}>
        <Icon size={20} color={active ? colors.onPrimary : colors.textMuted} />
        <Txt variant="bodyStrong" color={active ? colors.onPrimary : colors.text}>
          {item.label}
        </Txt>
      </View>
      {item.group === 'demo' && (
        <View style={{ paddingHorizontal: space[2], paddingVertical: 2, borderRadius: radius.sm, backgroundColor: 'rgba(0,0,0,0.1)' }}>
          <Txt variant="micro" color={active ? colors.onPrimary : colors.textMuted}>
            DEMO
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

function Sidebar({ width }: { width: number }) {
  const { colors } = useTheme();
  return (
    <ScrollView
      role="navigation"
      accessibilityLabel="Primary navigation"
      style={{ width, flexGrow: 0, borderRightWidth: 1, borderRightColor: colors.border }}
      contentContainerStyle={{ padding: space[4], gap: space[6], minHeight: '100%' }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Logo size={44} />
        <View>
          <Txt variant="h2">{brand.appName}</Txt>
          <Txt variant="small" tone="subtle">
            {brand.city}
          </Txt>
        </View>
      </View>

      <View style={{ gap: space[1.5] }}>
        <Txt variant="eyebrow" tone="subtle" style={{ paddingHorizontal: space[3], marginBottom: space[1] }}>
          Visitor guide
        </Txt>
        {NAV.filter((n) => n.group === 'visitor').map((n) => (
          <SidebarItem key={n.href} item={n} />
        ))}
      </View>

      <View style={{ gap: space[1.5], paddingTop: space[4], borderTopWidth: 1, borderTopColor: colors.border }}>
        <Txt variant="eyebrow" color={colors.demo} style={{ paddingHorizontal: space[3], marginBottom: space[1] }}>
          Demo tools
        </Txt>
        {NAV.filter((n) => n.group === 'demo').map((n) => (
          <SidebarItem key={n.href} item={n} />
        ))}
      </View>

      <View style={{ flex: 1 }} />
      <ThemeToggle />
      <View style={{ padding: space[4], borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: space[2] }}>
        <Txt variant="small" tone="muted">
          Crowd levels
        </Txt>
        <SimulatedChip freshness="Live from gate scans; simulator traffic is labelled" />
      </View>
    </ScrollView>
  );
}

function PhoneTopBar() {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: space[4],
        paddingVertical: space[2],
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        gap: space[2],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Logo size={36} />
        <Txt variant="h3">{brand.appName}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: space[2] }}>
        {NAV.filter((n) => n.group === 'demo').map((n) => {
          const active = isActive(pathname, n.href);
          const Icon = n.icon;
          return (
            <Pressable
              key={n.href}
              accessibilityRole="link"
              accessibilityLabel={`${n.label} (demo tool)`}
              accessibilityState={{ selected: active }}
              onPress={() => router.navigate(n.href)}
              style={{
                minHeight: touch.min,
                minWidth: touch.min,
                borderRadius: radius.lg,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: active ? colors.demo : colors.borderStrong,
                backgroundColor: active ? colors.demo : colors.surface,
              }}
            >
              <Icon size={18} color={active ? colors.onDemo : colors.text} />
            </Pressable>
          );
        })}
        <ThemeToggle compact />
      </View>
    </View>
  );
}

function BottomTabs({ bottomInset }: { bottomInset: number }) {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Main navigation"
      style={{
        flexDirection: 'row',
        gap: space[1],
        paddingHorizontal: space[2],
        paddingTop: space[1.5],
        paddingBottom: Math.max(bottomInset, space[1.5]),
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {NAV.filter((n) => n.group === 'visitor').map((n) => {
        const active = isActive(pathname, n.href);
        const Icon = n.icon;
        return (
          <Pressable
            key={n.href}
            accessibilityRole="tab"
            accessibilityLabel={n.label}
            accessibilityState={{ selected: active }}
            onPress={() => router.navigate(n.href)}
            style={{
              flex: 1,
              minHeight: touch.tabBar,
              borderRadius: radius.xl,
              alignItems: 'center',
              justifyContent: 'center',
              gap: space[1],
              backgroundColor: active ? colors.primary : 'transparent',
            }}
          >
            <Icon size={20} color={active ? colors.onPrimary : colors.textMuted} />
            <Txt variant="caption" color={active ? colors.onPrimary : colors.textMuted}>
              {n.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
