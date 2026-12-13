import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { GlassCard, space, Txt, useTheme } from '@citypulse/shared';
import { DEMO, SIDEBAR, type NavItem } from '../../nav';

/** Phone "More": the screens that don't fit in the tab bar, plus the demo tools. */
export default function MoreRoute() {
  const more = SIDEBAR.filter((n) => n.href === '/app/crowdpulse' || n.href === '/app/settings');
  return (
    <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[12], gap: space[5] }}>
      <Txt variant="display" accessibilityRole="header">
        More
      </Txt>
      <Group items={more} />
      <Txt variant="eyebrow" tone="subtle">
        Demo tools
      </Txt>
      <Group items={DEMO} demo />
    </ScrollView>
  );
}

function Group({ items, demo = false }: { items: NavItem[]; demo?: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <GlassCard padded={false}>
      {items.map((n, i) => {
        const Icon = n.icon;
        return (
          <Pressable
            key={n.href}
            accessibilityRole="link"
            accessibilityLabel={demo ? `${n.label} (demo tool)` : n.label}
            onPress={() => router.navigate(n.href)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: colors.glassBorder }}
          >
            <Icon size={20} color={demo ? colors.demo : colors.accent} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{n.label}</Txt>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        );
      })}
    </GlassCard>
  );
}
