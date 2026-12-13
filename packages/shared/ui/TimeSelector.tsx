import { Clock3, History, TrendingUp } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { TIME_CHOICES } from '../timeline';
import { useTheme } from '../theme';
import { radius, space } from '../tokens/layout';
import type { CrowdAt, TimeChoice } from '../types';
import { Txt } from './Txt';

/**
 * Segmented time control: Now, +1 h, +2 h, +3 h, Earlier today. 44 px targets, text on every
 * segment. Under it, for any choice other than Now: the source label (e.g. "Predicted from
 * simulated history") and one short "why" line from the BFF.
 */
export function TimeSelector({
  value,
  onChange,
  timeline,
  error,
}: {
  value: TimeChoice;
  onChange: (v: TimeChoice) => void;
  timeline?: CrowdAt | null;
  error?: boolean;
}) {
  const { colors } = useTheme();
  const Icon = value === 'earlier' ? History : value === 'now' ? Clock3 : TrendingUp;
  return (
    <View style={{ gap: space[2] }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Show crowd levels for"
          style={{
            flexDirection: 'row',
            padding: 3,
            gap: 3,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            backgroundColor: colors.glass,
          }}
        >
          {TIME_CHOICES.map((c) => {
            const on = c.value === value;
            return (
              <Pressable
                key={c.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={c.a11y}
                onPress={() => onChange(c.value)}
                style={{
                  minHeight: 44,
                  minWidth: 56,
                  paddingHorizontal: space[3],
                  justifyContent: 'center',
                  alignItems: 'center',
                  borderRadius: radius.md,
                  backgroundColor: on ? colors.primary : 'transparent',
                }}
              >
                <Txt variant="bodyStrong" color={on ? colors.onPrimary : colors.text}>
                  {c.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {value !== 'now' && (
        <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }} accessibilityLiveRegion="polite">
          <Icon size={16} color={colors.textMuted} aria-hidden />
          <View style={{ flex: 1, gap: 2 }}>
            {error ? (
              <Txt variant="small" tone="muted">
                Stored history is unavailable right now, so this time can't be shown. Showing live levels.
              </Txt>
            ) : timeline ? (
              <>
                <Txt variant="bodyStrong">{timeline.label}</Txt>
                <Txt variant="small" tone="muted">
                  Why: {timeline.why}
                </Txt>
              </>
            ) : (
              <Txt variant="small" tone="muted">
                Loading…
              </Txt>
            )}
          </View>
        </View>
      )}
    </View>
  );
}
