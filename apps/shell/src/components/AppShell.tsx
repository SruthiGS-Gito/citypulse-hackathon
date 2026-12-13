import { usePathname, useRouter } from 'expo-router';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Cpu,
  Globe,
  Info,
  Moon,
  Play,
  RotateCcw,
  ScanLine,
  Search,
  Settings as SettingsIcon,
  Shield,
  Sun,
  Ticket,
  UserRound,
  X,
} from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  api,
  brand,
  Button,
  elevation,
  IconButton,
  istDay,
  istTime,
  layout,
  matchesQuery,
  PageFooterProvider,
  PRIMARY_ACTION_CLEARANCE,
  Popover,
  radius,
  space,
  StatusWord,
  Tooltip,
  touch,
  Txt,
  useBreakpoint,
  usePolling,
  useRequest,
  useSettings,
  useSheetOpen,
  useSimulatedSourcesActive,
  useTheme,
} from '@citypulse/shared';
import { useDemoAutoseed } from '../useDemoAutoseed';
import { useNextPass } from '../useNextPass';
import { isActive, SIDEBAR, TABS, type NavItem } from '../nav';
import { Menu } from './Menu';
import { MiniPlayerDock } from './MiniPlayerDock';

const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';

/**
 * The app frame (DESIGN.md). Laptop: icon rail (72 px, expands to 240) + top bar + one scroll area.
 * Phone: top bar + one scroll area + bottom tabs. The footer sits at the end of every page's
 * scroll (via PageFooterProvider); the next-stop button floats above the mini player.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const [settings, update] = useSettings();
  const collapsed = settings.sidebarCollapsed;
  const pathname = usePathname();
  useDemoAutoseed();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const main = (
    <View role="main" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
      <View key={pathname} style={{ flex: 1, minHeight: 0 }} {...({ dataSet: { route: 'true' } } as object)}>
        <PageFooterProvider value={<AppFooter />}>{children}</PageFooterProvider>
      </View>
      <NextStopButton />
      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </View>
  );

  if (isLaptop) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background, overflow: 'hidden' }}>
        <Sidebar collapsed={collapsed} onToggle={() => update({ sidebarCollapsed: !collapsed })} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <TopBar onToast={setToast} />
          {main}
          <MiniPlayerDock />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top, overflow: 'hidden' }}>
      <TopBar phone onToast={setToast} />
      {main}
      <MiniPlayerDock />
      <BottomTabs bottomInset={insets.bottom} />
    </View>
  );
}

export function Logo({ compact = false, iconOnly = false }: { compact?: boolean; iconOnly?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }} accessible accessibilityLabel={brand.appName}>
      <Activity size={compact ? 24 : 28} color={colors.accent} strokeWidth={2.5} aria-hidden />
      {!iconOnly && (
        <Txt variant="h3" numberOfLines={1} style={{ fontSize: compact ? 16 : 20, letterSpacing: 0.5 }}>
          {brand.appName}
        </Txt>
      )}
    </View>
  );
}

/** Sun / moon icon: switches theme. */
export function ThemeToggle() {
  const { colors, name, toggle } = useTheme();
  const toDark = name === 'light';
  const Icon = toDark ? Moon : Sun;
  return (
    <IconButton label={toDark ? 'Switch to dark theme' : 'Switch to light theme'} onPress={toggle}>
      <Icon size={20} color={colors.text} aria-hidden />
    </IconButton>
  );
}

/** Search: filters places (name, category or style tag) as you type; Enter opens the first. */
function PlaceSearch({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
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
    <View style={{ position: 'relative', zIndex: 30, flex: 1, minWidth: 0, maxWidth: 480 }}>
      <View
        style={{
          height: touch.min,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          paddingHorizontal: space[3],
          borderRadius: radius.control,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Search size={18} color={colors.textMuted} aria-hidden />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus={autoFocus}
          placeholder="Search places or styles"
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel="Search places or styles"
          onSubmitEditing={() => hits[0] && open(hits[0].id)}
          style={{ flex: 1, minWidth: 0, height: touch.min - 2, color: colors.text, fontSize: 14, outlineStyle: 'none' } as object}
        />
        {q.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQ('')} style={{ height: 36, width: 36, alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} color={colors.textMuted} aria-hidden />
          </Pressable>
        )}
      </View>
      {query.length > 0 && (
        <View
          accessibilityLabel="Search results"
          {...({ dataSet: { popover: 'true' } } as object)}
          style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: space[2], padding: space[2], borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...elevation[2] }}
        >
          {hits.length === 0 ? (
            <Txt tone="muted" style={{ padding: space[3] }}>
              {places.status === 'loading' ? 'Loading places…' : places.status === 'error' ? "Can't reach the server." : 'No place matches.'}
            </Txt>
          ) : (
            hits.map((a) => {
              const lvl = a.crowd.status === 'NO_RECENT_DATA' ? null : a.crowd.level;
              return (
                <Pressable
                  key={a.id}
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${a.name}`}
                  onPress={() => open(a.id)}
                  {...({ dataSet: { nounderline: 'true' } } as object)}
                  style={(s) => ({
                    minHeight: touch.min,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[3],
                    paddingHorizontal: space[3],
                    borderRadius: radius.control,
                    backgroundColor: (s as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
                  })}
                >
                  <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {a.name}
                  </Txt>
                  <StatusWord level={lvl} />
                </Pressable>
              );
            })
          )}
        </View>
      )}
    </View>
  );
}

/** Globe icon: language menu (English now, Malayalam coming soon). */
function LanguageMenu() {
  const { colors } = useTheme();
  return (
    <Menu
      label="Language: English"
      trigger={() => (
        <Tooltip text="Language">
          <View style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control }}>
            <Globe size={20} color={colors.text} aria-hidden />
          </View>
        </Tooltip>
      )}
      items={[
        { label: 'English', hint: 'Current language' },
        { label: 'മലയാളം (Malayalam)', hint: 'Coming soon', disabled: true },
      ]}
    />
  );
}

/** Avatar: account, settings, help, privacy, about, and the demo tools group. */
function ProfileMenu({ onToast }: { onToast: (t: string) => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const ic = (Icon: typeof Info, demo = false) => <Icon size={18} color={demo ? colors.demo : colors.textMuted} aria-hidden />;
  const demoCall = async (what: 'scenario' | 'reset') => {
    if (!GATE_KEY) return onToast('Demo tools need the demo gate key (EXPO_PUBLIC_DEMO_GATE_KEY) in apps/shell/.env.');
    try {
      if (what === 'scenario') {
        await api.demoScenario(GATE_KEY);
        onToast('Demo scenario started: simulated scans are coming in.');
      } else {
        await api.demoReset(GATE_KEY);
        onToast('Demo reset: crowd levels and demo passes cleared.');
      }
    } catch {
      onToast("Couldn't reach the server. Is the BFF running?");
    }
  };
  return (
    <Menu
      label="Account menu"
      header={
        <View style={{ padding: space[3], gap: 2, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: space[1] }}>
          <Txt variant="bodyStrong">Account: Guest</Txt>
          <Txt variant="small" tone="muted">
            No sign-in needed. Your passes stay in this browser.
          </Txt>
        </View>
      }
      trigger={() => (
        <Tooltip text="Account">
          <View style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.border }}>
              <UserRound size={18} color={colors.accent} aria-hidden />
            </View>
          </View>
        </Tooltip>
      )}
      items={[
        { label: 'Settings', icon: ic(SettingsIcon), onPress: () => router.navigate('/app/settings') },
        { label: 'Help center', icon: ic(CircleHelp), onPress: () => router.navigate('/help') },
        { label: 'Privacy and security', icon: ic(Shield), onPress: () => router.navigate('/privacy') },
        { label: 'About and credits', icon: ic(Info), onPress: () => router.navigate('/about') },
        { section: 'Demo tools', label: 'Staff scanner', icon: ic(ScanLine, true), onPress: () => router.navigate('/app/scanner') },
        { label: 'System Intelligence', icon: ic(Cpu, true), onPress: () => router.navigate('/app/system') },
        { label: 'Run demo scenario', hint: 'Simulated scans', icon: ic(Play, true), onPress: () => void demoCall('scenario') },
        { label: 'Reset demo', icon: ic(RotateCcw, true), onPress: () => void demoCall('reset') },
      ]}
    />
  );
}

/** The quiet honesty label: one chip in the top bar, details behind (i). */
function DemoDataChip({ compact = false }: { compact?: boolean }) {
  const { colors } = useTheme();
  const simulated = useSimulatedSourcesActive();
  if (!simulated) return null;
  return (
    <Popover
      label="Demo data: what this means"
      width={320}
      trigger={() => (
        <View
          style={{
            height: 32,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[1],
            paddingHorizontal: space[2],
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.simulatedChipBg,
          }}
        >
          <Txt variant="small" color={colors.simulatedChipText}>
            {compact ? 'Demo' : 'Demo data'}
          </Txt>
          <Info size={14} color={colors.simulatedChipText} aria-hidden />
        </View>
      )}
    >
      <Txt variant="h4">This is a demo</Txt>
      <Txt variant="small" tone="muted">
        Crowd levels come from simulated gate scans made by a scan simulator, not from real visitors. Forecasts and
        &quot;earlier today&quot; are built from simulated history.
      </Txt>
      <Txt variant="small" tone="muted">
        Place names, locations and photos are real and cited on the About page. Opening hours are not verified yet.
      </Txt>
      <Txt variant="small" tone="muted">
        CityPulse is a hackathon demo, not an official service.
      </Txt>
    </Popover>
  );
}

function TopBar({ phone = false, onToast }: { phone?: boolean; onToast: (t: string) => void }) {
  const { colors } = useTheme();
  const { width } = useBreakpoint();
  const router = useRouter();
  const [searching, setSearching] = useState(false);
  const bar = {
    height: phone ? 56 : layout.barHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space[2],
    paddingHorizontal: phone ? space[3] : space[6],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
    zIndex: 20,
  };
  if (phone) {
    if (searching) {
      return (
        <View role="banner" style={bar}>
          <PlaceSearch autoFocus onDone={() => setSearching(false)} />
          <IconButton label="Close search" onPress={() => setSearching(false)}>
            <X size={20} color={colors.text} aria-hidden />
          </IconButton>
        </View>
      );
    }
    return (
      <View role="banner" style={bar}>
        <Pressable accessibilityRole="link" accessibilityLabel="CityPulse home page" onPress={() => router.navigate('/')} style={{ height: touch.min, justifyContent: 'center' }} {...({ dataSet: { nounderline: 'true' } } as object)}>
          <Logo compact iconOnly={width < 400} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <DemoDataChip compact />
        <IconButton label="Search places" onPress={() => setSearching(true)}>
          <Search size={20} color={colors.text} aria-hidden />
        </IconButton>
        <ThemeToggle />
        <ProfileMenu onToast={onToast} />
      </View>
    );
  }
  return (
    <View role="banner" style={bar}>
      <PlaceSearch />
      <View style={{ flex: 1 }} />
      <DemoDataChip />
      <LanguageMenu />
      <ThemeToggle />
      <ProfileMenu onToast={onToast} />
    </View>
  );
}

function SidebarItem({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const active = isActive(usePathname(), item.href);
  const Icon = item.icon;
  return (
    <Tooltip text={item.label} side="right" show={collapsed}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: active }}
        aria-current={active ? 'page' : undefined}
        onPress={() => router.navigate(item.href)}
        {...({ dataSet: { nounderline: 'true' } } as object)}
        style={(state) => ({
          width: collapsed ? layout.rail.collapsed - space[3] * 2 : layout.rail.expanded - space[3] * 2,
          height: touch.comfortable,
          paddingHorizontal: 14,
          borderRadius: radius.control,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          overflow: 'hidden',
          backgroundColor: active ? colors.accentSoft : (state as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
        })}
      >
        <Icon size={20} color={active ? colors.accent : colors.textMuted} aria-hidden />
        {!collapsed && (
          <Txt variant="bodyStrong" numberOfLines={1} color={active ? colors.text : colors.textMuted}>
            {item.label}
          </Txt>
        )}
      </Pressable>
    </Tooltip>
  );
}

/** Icon rail (72 px) that expands to 240 px with labels. Never scrolls: five items always fit. */
function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const width = collapsed ? layout.rail.collapsed : layout.rail.expanded;
  return (
    <View
      role="navigation"
      accessibilityLabel="Primary navigation"
      {...({ dataSet: { sidebar: 'true' } } as object)}
      style={{ width, height: '100%', borderRightWidth: 1, borderRightColor: colors.border, backgroundColor: colors.surface, zIndex: 25 }}
    >
      <View style={{ height: layout.barHeight, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[3] + 10, borderBottomWidth: 1, borderBottomColor: colors.border, overflow: 'hidden' }}>
        <Pressable accessibilityRole="link" accessibilityLabel="CityPulse home page" onPress={() => router.navigate('/')} style={{ height: touch.min, justifyContent: 'center' }} {...({ dataSet: { nounderline: 'true' } } as object)}>
          <Logo iconOnly={collapsed} />
        </Pressable>
      </View>
      <View style={{ padding: space[3], gap: space[1] }}>
        {SIDEBAR.map((n) => (
          <SidebarItem key={n.href} item={n} collapsed={collapsed} />
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ padding: space[3], alignItems: collapsed ? 'center' : 'flex-end' }}>
        <IconButton label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onPress={onToggle} expanded={!collapsed} tooltipSide="right" bordered>
          {collapsed ? <ChevronRight size={20} color={colors.textMuted} aria-hidden /> : <ChevronLeft size={20} color={colors.textMuted} aria-hidden />}
        </IconButton>
      </View>
    </View>
  );
}

/**
 * "Your next stop": a round ticket button bottom-right of the content area (so it always sits
 * above the mini player). Tap opens a small card; tap again closes it.
 */
function NextStopButton() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isLaptop } = useBreakpoint();
  const pathname = usePathname();
  // On phones, Home and place pages have a floating "Get timed entry" bar: sit above it.
  const lift = !isLaptop && (pathname === '/app' || pathname.startsWith('/app/attraction')) ? PRIMARY_ACTION_CLEARANCE - space[4] : 0;
  // Never cover a bottom sheet (e.g. the Explore place sheet on phones): hide while one is open.
  const sheetOpen = useSheetOpen();
  const [open, setOpen] = useState(false);
  const { passes, next } = useNextPass();
  const places = usePolling((s) => api.attractions(s), 15_000, []);
  const place = next && places.status === 'success' ? places.data.find((a) => a.id === next.attractionId) : undefined;
  const level = place && place.crowd.status !== 'NO_RECENT_DATA' ? place.crowd.level : null;
  if (sheetOpen) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', right: space[4], bottom: space[4] + lift, alignItems: 'flex-end', gap: space[2], zIndex: 40 }}>
      {open && (
        <View
          accessibilityLabel="Your next stop"
          {...({ dataSet: { popover: 'true' } } as object)}
          style={{ width: 280, padding: space[4], gap: space[2], borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...elevation[3] }}
        >
          <Txt variant="small" tone="subtle">
            Your next stop
          </Txt>
          {next ? (
            <>
              <Txt variant="h4" numberOfLines={2}>
                {place?.name ?? next.attractionId}
              </Txt>
              <Txt variant="small" tone="muted">
                {istDay(next.slotStart)} · {istTime(next.slotStart)}–{istTime(next.slotEnd)} IST
              </Txt>
              <StatusWord level={level} suffix=" now" />
              <Button kind="primary" label="Show my pass" icon={<Ticket size={16} color={colors.onPrimary} aria-hidden />} onPress={() => { setOpen(false); router.navigate('/app/pass'); }} />
            </>
          ) : (
            <>
              <Txt variant="h4">{passes.status === 'error' ? "Can't reach the server" : 'No pass yet'}</Txt>
              <Button kind="primary" label="Book a timed pass" icon={<Ticket size={16} color={colors.onPrimary} aria-hidden />} onPress={() => { setOpen(false); router.navigate('/app/pass'); }} />
            </>
          )}
        </View>
      )}
      <Tooltip text={open ? 'Close next stop' : 'Your next stop'} side="top" show={!open}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={open ? 'Close your next stop' : next ? 'Your next stop: pass booked' : 'Your next stop: no pass yet'}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={(s) => ({
            width: 56,
            height: 56,
            borderRadius: 28,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: (s as { hovered?: boolean }).hovered ? colors.primaryHover : colors.primary,
            ...elevation[3],
          })}
        >
          {open ? <X size={22} color={colors.onPrimary} aria-hidden /> : <Ticket size={22} color={colors.onPrimary} aria-hidden />}
          {!open && next && <View style={{ position: 'absolute', top: 10, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.cta, borderWidth: 2, borderColor: colors.primary }} />}
        </Pressable>
      </Tooltip>
    </View>
  );
}

function Toast({ text, onClose }: { text: string; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" role="status" style={{ position: 'absolute', top: space[4], alignSelf: 'center', zIndex: 80, maxWidth: 520, marginHorizontal: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingLeft: space[4], paddingRight: space[1], borderRadius: radius.control, backgroundColor: colors.text, ...elevation[3] }}>
        <Txt variant="bodyStrong" color={colors.background} style={{ flexShrink: 1, paddingVertical: space[3] }}>
          {text}
        </Txt>
        <IconButton label="Dismiss" onPress={onClose}>
          <X size={18} color={colors.background} aria-hidden />
        </IconButton>
      </View>
    </View>
  );
}

/** Slim footer at the end of every app page. */
export function AppFooter() {
  const { colors } = useTheme();
  const router = useRouter();
  const links: [string, string][] = [
    ['Help', '/help'],
    ['Privacy', '/privacy'],
    ['Terms', '/terms'],
    ['Credits', '/about'],
  ];
  return (
    <View
      role="contentinfo"
      style={{
        minHeight: layout.footerHeight,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: space[4],
        rowGap: 0,
        paddingHorizontal: space[4],
        paddingBottom: space[12],
        paddingTop: space[2],
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      {links.map(([label, href]) => (
        <Pressable
          key={href + label}
          accessibilityRole="link"
          onPress={() => router.navigate(href as never)}
          style={{ height: touch.min, justifyContent: 'center', paddingHorizontal: space[1] }}
        >
          <Txt variant="small" tone="muted">
            {label}
          </Txt>
        </Pressable>
      ))}
      <Txt variant="small" tone="subtle" style={{ height: touch.min, lineHeight: touch.min }}>
        CityPulse demo, not an official service
      </Txt>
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
        paddingHorizontal: space[1],
        paddingBottom: bottomInset,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {TABS.map((n) => {
        const active = isActive(pathname, n.href);
        const Icon = n.icon;
        return (
          <Pressable
            key={n.href}
            accessibilityRole="tab"
            accessibilityLabel={n.label}
            accessibilityState={{ selected: active }}
            onPress={() => router.navigate(n.href)}
            style={{ flex: 1, flexBasis: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}
          >
            <Icon size={20} color={active ? colors.accent : colors.textMuted} aria-hidden />
            <Txt variant="small" numberOfLines={1} color={active ? colors.accent : colors.textMuted}>
              {n.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export const isWeb = Platform.OS === 'web';
