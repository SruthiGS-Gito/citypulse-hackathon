import { usePathname, useRouter } from 'expo-router';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Info,
  Languages,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings as SettingsIcon,
  Shield,
  Sun,
  UserRound,
  X,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  api,
  brand,
  CrowdBadge,
  elevation,
  glassBlur,
  GlassCard,
  istDay,
  istTime,
  layout,
  radius,
  SimulatedChip,
  space,
  touch,
  Txt,
  useBreakpoint,
  usePolling,
  useRequest,
  matchesQuery,
  useSettings,
  useTheme,
} from '@citypulse/shared';
import { useNextPass } from '../useNextPass';
import { DEMO, isActive, SIDEBAR, TABS, type NavItem } from '../nav';
import { Menu } from './Menu';
import { MiniPlayerDock } from './MiniPlayerDock';

/** Navy-to-indigo page background (light theme: soft off-white), behind every screen. */
function Backdrop() {
  const { colors } = useTheme();
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} aria-hidden pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="page-bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.backgroundTop} />
            <Stop offset="1" stopColor={colors.backgroundBottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#page-bg)" />
      </Svg>
    </View>
  );
}

/** Laptop (>= 768 px): collapsible sidebar + top bar. Phone: top bar + bottom tabs. */
export function AppShell({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { isLaptop, isWide } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const [settings, update] = useSettings();
  const collapsed = settings.sidebarCollapsed;

  if (isLaptop) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
        <Backdrop />
        <Sidebar
          width={collapsed ? 80 : isWide ? layout.sidebarWidth.lg - 32 : layout.sidebarWidth.md - 24}
          collapsed={collapsed}
          onToggle={() => update({ sidebarCollapsed: !collapsed })}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <TopBar />
          <View role="main" style={{ flex: 1, width: '100%', maxWidth: layout.maxContentWidth + 160, alignSelf: 'center', paddingHorizontal: space[6], paddingTop: space[4] }}>
            {children}
          </View>
          <MiniPlayerDock />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <Backdrop />
      <TopBar phone />
      <View role="main" style={{ flex: 1 }}>
        {children}
      </View>
      <MiniPlayerDock />
      <BottomTabs bottomInset={insets.bottom} />
    </View>
  );
}

export function Logo({ compact = false, iconOnly = false }: { compact?: boolean; iconOnly?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2.5] }} accessible accessibilityLabel={brand.appName}>
      <Activity size={compact ? 24 : 30} color={colors.accent} strokeWidth={2.5} aria-hidden />
      {!iconOnly && (
        <View>
          <Txt variant="h3" style={{ fontSize: compact ? 18 : 22, letterSpacing: 1 }}>
            {brand.appName.toUpperCase()}
          </Txt>
          {!compact && (
            <Txt variant="small" color={colors.accent}>
              {brand.city}
            </Txt>
          )}
        </View>
      )}
    </View>
  );
}

const pill = (colors: ReturnType<typeof useTheme>['colors']) => ({
  minHeight: touch.min,
  minWidth: touch.min,
  paddingHorizontal: space[3],
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: colors.glassBorder,
  backgroundColor: colors.glass,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  gap: space[2],
});

export function ThemeToggle({ compact }: { compact?: boolean }) {
  const { colors, name, toggle } = useTheme();
  const toDark = name === 'light';
  const Icon = toDark ? Moon : Sun;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={toDark ? 'Switch to dark mode' : 'Switch to light mode'}
      onPress={toggle}
      style={pill(colors)}
    >
      <Icon size={16} color={toDark ? colors.text : colors.cta} aria-hidden />
      <Txt variant="small">{compact ? (toDark ? 'Dark' : 'Light') : `${toDark ? 'Dark' : 'Light'} mode`}</Txt>
    </Pressable>
  );
}

/** Search: filters places by name as you type; Enter or a click opens the place. */
function PlaceSearch({ onDone }: { onDone?: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const [q, setQ] = useState('');
  const places = useRequest((s) => api.attractions(s), []);
  const query = q.trim().toLowerCase();
  const hits = query && places.status === 'success' ? places.data.filter((a) => matchesQuery(a, query)).slice(0, 6) : [];
  const open = (id: string) => {
    setQ('');
    onDone?.();
    router.navigate({ pathname: '/app/attraction/[id]', params: { id } });
  };
  return (
    <View style={{ position: 'relative', zIndex: 30, flex: 1, minWidth: 180, maxWidth: 480 }}>
      <View style={{ ...pill(colors), justifyContent: 'flex-start' }}>
        <Search size={18} color={colors.textMuted} aria-hidden />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search places"
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel="Search places"
          onSubmitEditing={() => hits[0] && open(hits[0].id)}
          style={{ flex: 1, minHeight: touch.min, color: colors.text, fontSize: 15, outlineStyle: 'none' } as object}
        />
        {q.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQ('')} style={{ minHeight: 36, minWidth: 36, alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} color={colors.textMuted} aria-hidden />
          </Pressable>
        )}
      </View>
      {query.length > 0 && (
        <View
          accessibilityLabel="Search results"
          style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: space[2], padding: space[2], borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...elevation[2] }}
        >
          {hits.length === 0 ? (
            <Txt tone="muted" style={{ padding: space[3] }}>
              {places.status === 'loading' ? 'Loading places…' : places.status === 'error' ? "Can't reach the server." : 'No place matches.'}
            </Txt>
          ) : (
            hits.map((a) => (
              <Pressable
                key={a.id}
                accessibilityRole="link"
                accessibilityLabel={`Open ${a.name}`}
                onPress={() => open(a.id)}
                style={(s) => ({
                  minHeight: touch.min,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: space[3],
                  paddingHorizontal: space[3],
                  borderRadius: radius.lg,
                  backgroundColor: (s as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
                })}
              >
                <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                  {a.name}
                </Txt>
                <CrowdBadge level={a.crowd.status === 'NO_RECENT_DATA' ? null : a.crowd.level} size="sm" />
              </Pressable>
            ))
          )}
        </View>
      )}
    </View>
  );
}

function LanguageMenu({ compact = false }: { compact?: boolean }) {
  const { colors } = useTheme();
  return (
    <Menu
      label="Language: English"
      trigger={() => (
        <View style={pill(colors)}>
          <Languages size={16} color={colors.textMuted} aria-hidden />
          <Txt variant="small">{compact ? 'EN' : 'English'}</Txt>
        </View>
      )}
      items={[
        { label: 'English', hint: 'Current language' },
        { label: 'മലയാളം (Malayalam)', hint: 'Needs review: not available yet', disabled: true },
      ]}
    />
  );
}

function ProfileMenu() {
  const { colors, name, toggle } = useTheme();
  const router = useRouter();
  const ic = (Icon: typeof Info) => <Icon size={18} color={colors.textMuted} aria-hidden />;
  return (
    <Menu
      label="Guest menu"
      header={
        <View style={{ padding: space[3], gap: 2, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: space[1] }}>
          <Txt variant="bodyStrong">Guest</Txt>
          <Txt variant="small" tone="muted">
            No account needed. Your passes stay in this browser.
          </Txt>
        </View>
      }
      trigger={() => (
        <View style={{ ...pill(colors), paddingHorizontal: space[2] }}>
          <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
            <UserRound size={18} color={colors.accent} aria-hidden />
          </View>
          <Txt variant="small">Guest</Txt>
        </View>
      )}
      items={[
        { label: 'Help center', icon: ic(CircleHelp), onPress: () => router.navigate('/help') },
        { label: 'Settings', icon: ic(SettingsIcon), onPress: () => router.navigate('/app/settings') },
        { label: 'Appearance', hint: name === 'dark' ? 'Dark: switch to light' : 'Light: switch to dark', icon: ic(Palette), onPress: toggle },
        { label: 'Privacy', icon: ic(Shield), onPress: () => router.navigate('/privacy') },
        { label: 'About and credits', icon: ic(Info), onPress: () => router.navigate('/about') },
      ]}
    />
  );
}

function TopBar({ phone = false }: { phone?: boolean }) {
  const { colors } = useTheme();
  const { isWide } = useBreakpoint();
  const [searching, setSearching] = useState(false);
  if (phone) {
    return (
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.glassBorder, zIndex: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], paddingHorizontal: space[4], paddingVertical: space[2] }}>
          <Logo compact />
          <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={searching ? 'Close search' : 'Search places'}
              accessibilityState={{ expanded: searching }}
              onPress={() => setSearching((v) => !v)}
              style={pill(colors)}
            >
              {searching ? <X size={18} color={colors.text} aria-hidden /> : <Search size={18} color={colors.text} aria-hidden />}
              <Txt variant="small">{searching ? 'Close' : 'Search'}</Txt>
            </Pressable>
            <ProfileMenu />
          </View>
        </View>
        {searching && (
          <View style={{ paddingHorizontal: space[4], paddingBottom: space[2] }}>
            <PlaceSearch onDone={() => setSearching(false)} />
          </View>
        )}
      </View>
    );
  }
  return (
    <View
      role="banner"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.glassBorder, zIndex: 20 }}
    >
      <PlaceSearch />
      {isWide && <View style={{ flex: 1 }} />}
      <LanguageMenu compact={!isWide} />
      <ThemeToggle compact={!isWide} />
      <ProfileMenu />
    </View>
  );
}

function SidebarItem({ item, demo = false, collapsed }: { item: NavItem; demo?: boolean; collapsed: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const active = isActive(usePathname(), item.href);
  const Icon = item.icon;
  const tint = demo ? colors.demo : colors.accent;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={demo ? `${item.label} (demo tool)` : item.label}
      accessibilityState={{ selected: active }}
      aria-current={active ? 'page' : undefined}
      onPress={() => router.navigate(item.href)}
      {...({ title: collapsed ? item.label : undefined } as object)}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return {
          minHeight: touch.comfortable,
          paddingHorizontal: collapsed ? 0 : space[4],
          justifyContent: collapsed ? 'center' : 'flex-start',
          borderRadius: radius.xl,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3.5],
          borderWidth: 1,
          borderColor: active ? tint : 'transparent',
          backgroundColor: active ? colors.accentSoft : hovered ? colors.surfaceMuted : 'transparent',
        };
      }}
    >
      <Icon size={20} color={active ? tint : colors.textMuted} aria-hidden />
      {!collapsed && (
        <Txt variant="bodyStrong" color={active ? colors.text : colors.textMuted}>
          {item.label}
        </Txt>
      )}
    </Pressable>
  );
}

function Sidebar({ width, collapsed, onToggle }: { width: number; collapsed: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  const { isWide } = useBreakpoint();
  return (
    <ScrollView
      role="navigation"
      accessibilityLabel="Primary navigation"
      style={[{ width, flexGrow: 0, borderRightWidth: 1, borderRightColor: colors.glassBorder, backgroundColor: colors.glass }, glassBlur(18)]}
      contentContainerStyle={{ padding: collapsed ? space[3] : space[4], gap: space[5], minHeight: '100%' }}
    >
      <View style={{ flexDirection: collapsed ? 'column' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], paddingTop: space[2] }}>
        <Pressable accessibilityRole="link" accessibilityLabel="CityPulse: about this app" onPress={() => router.navigate('/')} style={{ minHeight: touch.min, justifyContent: 'center', paddingHorizontal: collapsed ? 0 : space[2] }}>
          <Logo iconOnly={collapsed} compact={!isWide} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          accessibilityState={{ expanded: !collapsed }}
          onPress={onToggle}
          {...({ title: collapsed ? 'Expand sidebar' : 'Collapse sidebar' } as object)}
          style={{ minHeight: touch.min, minWidth: touch.min, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg }}
        >
          <Toggle size={20} color={colors.textMuted} aria-hidden />
        </Pressable>
      </View>
      <View style={{ gap: space[1] }}>
        {SIDEBAR.map((n) => (
          <SidebarItem key={n.href} item={n} collapsed={collapsed} />
        ))}
      </View>
      <DemoTools collapsed={collapsed} />
      <View style={{ flex: 1 }} />
      {!collapsed && <NextStopCard />}
      {!collapsed && <SimulatedChip freshness="Crowd data is simulated" />}
    </ScrollView>
  );
}

/** Demo tools stay folded away unless you're on one of them. */
function DemoTools({ collapsed }: { collapsed: boolean }) {
  const { colors } = useTheme();
  const pathname = usePathname();
  const [open, setOpen] = useState(() => DEMO.some((n) => isActive(pathname, n.href)));
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <View style={{ gap: space[1], paddingTop: space[3], borderTopWidth: 1, borderTopColor: colors.glassBorder }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Demo tools"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        {...({ title: 'Demo tools' } as object)}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: space[2], paddingHorizontal: collapsed ? 0 : space[3], minHeight: touch.min }}
      >
        <Chevron size={16} color={colors.demo} aria-hidden />
        <Txt variant="eyebrow" color={colors.demo}>
          {collapsed ? 'Demo' : 'Demo tools'}
        </Txt>
      </Pressable>
      {open && DEMO.map((n) => <SidebarItem key={n.href} item={n} demo collapsed={collapsed} />)}
    </View>
  );
}

/** "Your next stop": the visitor's next booked pass and its live crowd level. */
function NextStopCard() {
  const { colors } = useTheme();
  const router = useRouter();
  const { passes, next } = useNextPass();
  const places = usePolling((s) => api.attractions(s), 10_000, []);
  const place = next && places.status === 'success' ? places.data.find((a) => a.id === next.attractionId) : undefined;
  const level = place && place.crowd.status !== 'NO_RECENT_DATA' ? place.crowd.level : null;
  return (
    <GlassCard style={{ gap: space[2], padding: space[4] }} accessibilityLabel="Your next stop">
      <Txt variant="small" tone="subtle">
        Your next stop
      </Txt>
      {next ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open pass for ${place?.name ?? next.attractionId}`}
          onPress={() => router.navigate('/app/pass')}
          style={{ gap: space[1.5] }}
        >
          <Txt variant="h4">{place?.name ?? next.attractionId}</Txt>
          <Txt variant="small" tone="muted">
            {istDay(next.slotStart)} · {istTime(next.slotStart)}–{istTime(next.slotEnd)} IST
          </Txt>
          <CrowdBadge level={level} size="sm" />
        </Pressable>
      ) : (
        <Pressable accessibilityRole="link" accessibilityLabel="No pass booked. Book a pass." onPress={() => router.navigate('/app/pass')} style={{ gap: space[1], minHeight: touch.min, justifyContent: 'center' }}>
          <Txt variant="bodyStrong">{passes.status === 'error' ? "Can't reach the server" : 'No pass booked yet'}</Txt>
          <Txt variant="small" color={colors.accent}>
            Book a timed pass →
          </Txt>
        </Pressable>
      )}
    </GlassCard>
  );
}

function BottomTabs({ bottomInset }: { bottomInset: number }) {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const onMore = ['/app/more', '/app/crowdpulse', '/app/settings', ...DEMO.map((d) => d.href)].some((h) => isActive(pathname, h));
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Main navigation"
      style={[
        {
          flexDirection: 'row',
          gap: space[1],
          paddingHorizontal: space[2],
          paddingTop: space[1.5],
          paddingBottom: Math.max(bottomInset, space[1.5]),
          borderTopWidth: 1,
          borderTopColor: colors.glassBorder,
          backgroundColor: colors.glassStrong,
        },
        glassBlur(16),
      ]}
    >
      {TABS.map((n) => {
        const active = n.href === '/app/more' ? onMore : isActive(pathname, n.href);
        const Icon = n.icon;
        return (
          <Pressable
            key={n.href}
            accessibilityRole="tab"
            accessibilityLabel={n.label}
            accessibilityState={{ selected: active }}
            onPress={() => router.navigate(n.href)}
            style={{ flex: 1, minHeight: touch.tabBar, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', gap: 3 }}
          >
            <Icon size={21} color={active ? colors.accent : colors.textMuted} aria-hidden />
            <Txt variant="caption" color={active ? colors.accent : colors.textMuted}>
              {n.label}
            </Txt>
            {active && <View style={{ width: 18, height: 2, borderRadius: 1, backgroundColor: colors.accent }} />}
          </Pressable>
        );
      })}
    </View>
  );
}
