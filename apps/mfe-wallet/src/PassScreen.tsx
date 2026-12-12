import { CreditCard } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  istDay,
  istTime,
  LoadingSkeleton,
  space,
  Txt,
  upcomingSlots,
  usePolling,
  useRequest,
  useTheme,
  type Pass,
} from '@citypulse/shared';
import { BoardingPass } from './BoardingPass';

const ERROR_TEXT: Record<string, string> = {
  RATE_LIMITED: 'Too many bookings in a short time. Wait a few seconds and try again.',
  BAD_SLOT: 'That slot is no longer available. Pick another one.',
  NOT_FOUND: 'That attraction is not bookable.',
  NETWORK: "Can't reach the CityPulse server.",
  SERVER_MISCONFIGURED: 'The server is missing its signing keys (see .env).',
};

/** Wallet: choose attraction + slot, demo payment, then the boarding pass with a live QR. */
export function PassScreen() {
  const { colors } = useTheme();
  const attractions = useRequest((s) => api.attractions(s), []);
  const passes = usePolling((s) => api.myPasses(s), 5000, []);
  const slots = useMemo(() => upcomingSlots(6), []);
  const [attractionId, setAttractionId] = useState<string | null>(null);
  const [slot, setSlot] = useState(slots[0]?.start ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const names = new Map(attractions.status === 'success' ? attractions.data.map((a) => [a.id, a.name]) : []);
  const myPasses: Pass[] = passes.status === 'success' ? passes.data : [];
  const current = myPasses.find((p) => p.passId === selected) ?? myPasses.find((p) => p.status === 'booked') ?? myPasses[0];

  const pay = async () => {
    if (!attractionId || !slot) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.buyPass(attractionId, slot);
      setSelected(created.passId);
      passes.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      setError(ERROR_TEXT[code] ?? (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space[6], maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <View>
        <Txt variant="eyebrow" color={colors.primary}>
          Wallet
        </Txt>
        <Txt variant="display" style={{ marginTop: space[1] }}>
          City pass
        </Txt>
        <Txt tone="muted">Timed entry with a QR code that refreshes every 30 seconds, so screenshots don't work.</Txt>
      </View>

      {passes.status === 'loading' && <LoadingSkeleton blocks={[420]} />}
      {passes.status === 'error' && (
        <ErrorState title="Can't load your passes" message="Check that the BFF is running, then try again." onRetry={passes.reload} />
      )}
      {current && <BoardingPass pass={current} attractionName={names.get(current.attractionId) ?? current.attractionId} />}

      <Card style={{ gap: space[5] }}>
        <Txt variant="h3">Book timed entry</Txt>

        <View style={{ gap: space[2] }}>
          <Txt variant="bodyStrong" nativeID="attraction-label">
            1. Attraction
          </Txt>
          {attractions.status === 'loading' && <LoadingSkeleton blocks={[44, 44]} />}
          {attractions.status === 'error' && <Txt tone="danger">Can't load attractions.</Txt>}
          {attractions.status === 'success' && (
            <View accessibilityLabelledBy="attraction-label" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {attractions.data.map((a) => (
                <Chip key={a.id} label={a.dayTrip ? `${a.name} (day trip)` : a.name} selected={a.id === attractionId} onPress={() => setAttractionId(a.id)} />
              ))}
            </View>
          )}
        </View>

        <View style={{ gap: space[2] }}>
          <Txt variant="bodyStrong" nativeID="slot-label">
            2. Time slot (IST, 1 hour)
          </Txt>
          <View accessibilityLabelledBy="slot-label" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {slots.map((s) => (
              <Chip key={s.start} label={s.isCurrent ? `${s.label} · now` : s.label} selected={s.start === slot} onPress={() => setSlot(s.start)} />
            ))}
          </View>
        </View>

        {error && (
          <Txt tone="danger" accessibilityRole="alert">
            {error}
          </Txt>
        )}
        <Button
          kind="cta"
          label="Demo payment · ₹0, no money moves"
          icon={<CreditCard size={18} color={colors.onCta} />}
          onPress={pay}
          loading={busy}
          disabled={!attractionId || !slot}
        />
        <Txt variant="small" tone="subtle">
          Demo only: no card details are asked for or stored. Your pass is linked to a random device id, not your name.
        </Txt>
      </Card>

      {myPasses.length > 0 && (
        <View style={{ gap: space[3] }}>
          <Txt variant="h3">My passes</Txt>
          {myPasses.map((p) => (
            <Chip
              key={p.passId}
              selected={p.passId === current?.passId}
              onPress={() => setSelected(p.passId)}
              label={`${names.get(p.attractionId) ?? p.attractionId} · ${istDay(p.slotStart)} ${istTime(p.slotStart)} · ${p.status}`}
            />
          ))}
        </View>
      )}
      {passes.status === 'success' && myPasses.length === 0 && (
        <EmptyState title="No passes yet" message="Pick an attraction and a slot above to get your first QR pass." />
      )}
    </View>
  );
}
