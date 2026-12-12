import { Minus, Plus, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  api,
  Button,
  Card,
  Chip,
  CrowdBadge,
  radius,
  space,
  touch,
  Txt,
  useTheme,
  type Interest,
  type Plan,
} from '@citypulse/shared';

const INTERESTS: Interest[] = ['Museums', 'Heritage', 'Outdoors'];
const MIN_H = 1;
const MAX_H = 6;

/** Asks the BFF for a calm route. The BFF enforces the 5 km-per-leg rule and skips day trips. */
export function PlanMyTime() {
  const { colors } = useTheme();
  const [hours, setHours] = useState(3);
  const [interests, setInterests] = useState<Interest[]>(['Museums', 'Heritage']);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (i: Interest) =>
    setInterests((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  const suggest = async () => {
    setLoading(true);
    setError(null);
    try {
      setPlan(await api.plan(hours, interests));
    } catch {
      setError("Couldn't build a route. Check the server and try again.");
    } finally {
      setLoading(false);
    }
  };

  const Step = ({ dir }: { dir: -1 | 1 }) => {
    const disabled = dir < 0 ? hours <= MIN_H : hours >= MAX_H;
    const Icon = dir < 0 ? Minus : Plus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? 'One hour less' : 'One hour more'}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setHours((h) => Math.min(MAX_H, Math.max(MIN_H, h + dir)))}
        style={{
          width: touch.comfortable,
          height: touch.comfortable,
          borderRadius: radius.lg,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceMuted,
          borderWidth: 1,
          borderColor: colors.border,
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <Icon size={18} color={colors.text} />
      </Pressable>
    );
  };

  return (
    <Card style={{ gap: space[5] }}>
      <View>
        <Txt variant="h3">Plan my time</Txt>
        <Txt tone="muted">A calm route built from current crowd levels.</Txt>
      </View>

      <View style={{ gap: space[2] }}>
        <Txt variant="bodyStrong" tone="muted" nativeID="hours-label">
          How many hours do you have?
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <Step dir={-1} />
          <View
            accessible
            accessibilityLabelledBy="hours-label"
            accessibilityLiveRegion="polite"
            aria-live="polite"
            style={{ minWidth: 88, alignItems: 'center' }}
          >
            <Txt variant="h3">
              {hours} {hours === 1 ? 'hour' : 'hours'}
            </Txt>
          </View>
          <Step dir={1} />
        </View>
      </View>

      <View style={{ gap: space[2] }}>
        <Txt variant="bodyStrong" tone="muted">
          Interests
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {INTERESTS.map((i) => (
            <Chip key={i} label={i} selected={interests.includes(i)} onPress={() => toggle(i)} />
          ))}
        </View>
      </View>

      <Button
        kind="inverse"
        label="Suggest calm route"
        loading={loading}
        icon={<Sparkles size={16} color={colors.background} />}
        onPress={suggest}
      />

      {error && (
        <Txt tone="danger" accessibilityRole="alert">
          {error}
        </Txt>
      )}

      {plan && (
        <View
          accessibilityLiveRegion="polite"
          style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.xl, padding: space[4], gap: space[3] }}
        >
          <Txt variant="eyebrow" color={colors.primary}>
            {plan.hours}h route • {plan.totalKm.toFixed(1)} km straight-line
          </Txt>
          {plan.stops.length === 0 ? (
            <Txt tone="muted">No places match those interests. Try adding one.</Txt>
          ) : (
            plan.stops.map((s) => (
              <View
                key={s.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: space[2],
                  backgroundColor: colors.surface,
                  borderRadius: radius.lg,
                  padding: space[2.5],
                }}
              >
                <Txt variant="bodyStrong" style={{ flexShrink: 1 }}>
                  {s.order}. {s.name}
                </Txt>
                <CrowdBadge level={s.level} size="sm" />
              </View>
            ))
          )}
          <Txt variant="small" tone="subtle">
            {plan.note}
          </Txt>
        </View>
      )}
    </Card>
  );
}
