import { CalendarClock, CreditCard, QrCode, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  Chip,
  ErrorState,
  GlassCard,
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
  Disclosure,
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
export function PassScreen({ initialAttractionId }: { initialAttractionId?: string }) {
  const { colors } = useTheme();
  const attractions = useRequest((s) => api.attractions(s), []);
  const passes = usePolling((s) => api.myPasses(s), 5000, []);
  const slots = useMemo(() => upcomingSlots(6), []);
  const [attractionId, setAttractionId] = useState<string | null>(initialAttractionId ?? null);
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

  const left = (
    <View style={{ gap: space[5] }}>
      {passes.status === 'loading' && <LoadingSkeleton blocks={[420]} />}
      {passes.status === 'error' && (
        <ErrorState title="Can't load your passes" message="Check that the BFF is running, then try again." onRetry={passes.reload} />
      )}
      {current && (
        <BoardingPass
          pass={current}
          attractionName={names.get(current.attractionId) ?? current.attractionId}
        />
      )}
      {passes.status === 'success' && !current && <NoPassTicket />}
    </View>
  );
  const bookForm = (
      <GlassCard style={{ gap: space[5] }}>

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
      </GlassCard>
  );

  const hasPass = Boolean(current);
  return (
    <View style={{ gap: space[5], width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <Txt variant="h2" accessibilityRole="header">
        CityPass
      </Txt>
      {left}
      {hasPass ? (
        <Disclosure title="Book another time" hint="Pick a place and a one-hour slot">
          {bookForm}
        </Disclosure>
      ) : (
        bookForm
      )}
      {myPasses.length > 1 && (
        <View style={{ gap: space[2] }}>
          <Txt variant="h3" nativeID="my-passes-label">
            My passes
          </Txt>
          <View accessibilityLabelledBy="my-passes-label" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {myPasses.map((p) => (
              <Chip
                key={p.passId}
                selected={p.passId === current?.passId}
                onPress={() => setSelected(p.passId)}
                label={`${names.get(p.attractionId) ?? p.attractionId} · ${istDay(p.slotStart)} ${istTime(p.slotStart)} · ${p.status}`}
              />
            ))}
          </View>
        </View>
      )}
      <Disclosure title="How your pass works" hint="Timed entry, refreshing QR, no personal data">
        <Benefits />
      </Disclosure>
    </View>
  );
}

/** Only statements that are true of this build. */
function Benefits() {
  const { colors } = useTheme();
  const items: { icon: ReactNode; title: string; text: string }[] = [
    { icon: <CalendarClock size={18} color={colors.accent} />, title: 'Timed entry', text: 'One-hour slot; the gate opens 15 minutes before it starts.' },
    { icon: <ShieldCheck size={18} color={colors.accent} />, title: 'Signed, single-use QR', text: 'Checked on the server: a reused, tampered or expired code is rejected.' },
    { icon: <RefreshCw size={18} color={colors.accent} />, title: 'Refreshes every 30 s', text: 'Each code lives 60 seconds, so a screenshot stops working.' },
    { icon: <WifiOff size={18} color={colors.accent} />, title: 'Offline-aware', text: "If the connection drops you see a warning; the last code is kept until it expires." },
    { icon: <QrCode size={18} color={colors.accent} />, title: 'No personal data', text: 'Linked to a random device id, not your name. Demo payment only.' },
  ];
  return (
    <GlassCard style={{ gap: space[3] }}>
      {items.map((b) => (
        <View key={b.title} style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
          <View aria-hidden style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            {b.icon}
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{b.title}</Txt>
            <Txt variant="small" tone="muted">
              {b.text}
            </Txt>
          </View>
        </View>
      ))}
    </GlassCard>
  );
}

/** Ticket-shaped empty state, so the pass area isn't blank before the first booking. */
function NoPassTicket() {
  const { colors } = useTheme();
  return (
    <GlassCard style={{ alignItems: 'center', gap: space[3], paddingVertical: space[8], borderStyle: 'dashed' }}>
      <QrCode size={44} color={colors.textSubtle} aria-hidden />
      <Txt variant="h3">No active pass</Txt>
      <Txt tone="muted" style={{ textAlign: 'center' }}>
        Pick an attraction and a time slot, then use the demo payment. Your QR pass appears here.
      </Txt>
    </GlassCard>
  );
}
