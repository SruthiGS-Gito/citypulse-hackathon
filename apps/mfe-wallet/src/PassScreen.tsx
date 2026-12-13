import { CreditCard } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  Disclosure,
  ErrorState,
  InfoButton,
  istDay,
  istTime,
  LoadingSkeleton,
  radius,
  Segmented,
  space,
  touch,
  Txt,
  upcomingSlots,
  usePolling,
  useRequest,
  useBreakpoint,
  useTheme,
  type Attraction,
  type Pass,
  type RequestState,
  PageHeader,
} from '@citypulse/shared';
import { BoardingPass } from './BoardingPass';
import { PlacePicker } from './PlacePicker';

const ERROR_TEXT: Record<string, string> = {
  RATE_LIMITED: 'Too many bookings in a short time. Wait a few seconds and try again.',
  BAD_SLOT: 'That time is no longer available. Pick another one.',
  NOT_FOUND: 'That place is not bookable.',
  NETWORK: "Can't reach the CityPulse server.",
  SERVER_MISCONFIGURED: 'The server is missing its signing keys.',
};

/** Pass: the QR ticket first. With no pass, a three-step booking: place, time, demo payment. */
export function PassScreen({ initialAttractionId }: { initialAttractionId?: string }) {
  const attractions = useRequest((s) => api.attractions(s), []);
  const passes = usePolling((s) => api.myPasses(s), 5000, []);
  const [selected, setSelected] = useState<string | null>(null);
  const { isLaptop: split, width } = useBreakpoint(); // 768 px and up: two columns
  const xl = width >= 1200; // 1200 px and up: use the width (booking steps side by side)

  const names = new Map(attractions.status === 'success' ? attractions.data.map((a) => [a.id, a.name]) : []);
  const myPasses: Pass[] = passes.status === 'success' ? passes.data : [];
  const upcoming = myPasses.filter((p) => p.status === 'booked' && Date.parse(p.slotEnd) > Date.now()).sort((a, b) => Date.parse(a.slotStart) - Date.parse(b.slotStart));
  const current = myPasses.find((p) => p.passId === selected) ?? upcoming[0];
  const others = myPasses.filter((p) => p.passId !== current?.passId).slice(0, 6);

  const booking = (
    <BookingSteps
      row={xl && !current}
      initialAttractionId={initialAttractionId}
      attractions={attractions}
      onBooked={(id) => {
        setSelected(id);
        passes.reload();
      }}
    />
  );

  return (
    <View style={{ gap: space[6], width: '100%', maxWidth: xl ? 1200 : split && current ? 960 : 560, alignSelf: 'center' }}>
      <PageHeader
        title="Pass"
        subtitle="Timed entry with a QR code"
        action={
          <InfoButton label="How your pass works" align="right">
            <Txt variant="small">One-hour slot. The gate opens 15 minutes before it starts.</Txt>
            <Txt variant="small">The QR code is signed, works once, and refreshes every 30 seconds, so a screenshot stops working.</Txt>
            <Txt variant="small">Linked to a random id on this device, not your name. Demo payment only: no card details are asked for.</Txt>
          </InfoButton>
        }
      />

      {passes.status === 'loading' && <LoadingSkeleton blocks={[460]} />}
      {passes.status === 'error' && <ErrorState title="Can't load your passes" message="The CityPulse server didn't respond." onRetry={passes.reload} />}

      {current ? (
        (() => {
          const extras = (
            <>
              {others.length > 0 && (
                <View style={{ gap: space[2] }}>
                  <Txt variant="h3" accessibilityRole="header">
                    Your other passes
                  </Txt>
                  {others.slice(0, split ? 3 : 6).map((p) => (
                    <PassRow key={p.passId} pass={p} name={names.get(p.attractionId) ?? p.attractionId} onPress={() => setSelected(p.passId)} />
                  ))}
                </View>
              )}
              <Disclosure title="Book another time" hint="Place, time, demo payment">
                {booking}
              </Disclosure>
            </>
          );
          return split ? (
            <BoardingPass split pass={current} attractionName={names.get(current.attractionId) ?? current.attractionId} aside={extras} />
          ) : (
            <>
              <BoardingPass pass={current} attractionName={names.get(current.attractionId) ?? current.attractionId} />
              {extras}
            </>
          );
        })()
      ) : (
        passes.status === 'success' && booking
      )}
    </View>
  );
}

function PassRow({ pass, name, onPress }: { pass: Pass; name: string; onPress: () => void }) {
  const { colors } = useTheme();
  const state = pass.status === 'booked' && Date.parse(pass.slotEnd) <= Date.now() ? 'expired' : pass.status;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Show pass for ${name}, ${istDay(pass.slotStart)} ${istTime(pass.slotStart)}, ${state}`}
      onPress={onPress}
      style={(s) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        paddingHorizontal: space[4],
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: (s as { hovered?: boolean }).hovered ? colors.surfaceMuted : colors.surface,
      })}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {name}
        </Txt>
        <Txt variant="small" tone="muted">
          {istDay(pass.slotStart)} · {istTime(pass.slotStart)}
        </Txt>
      </View>
      <Txt variant="small" tone="muted" style={{ textTransform: 'capitalize' }}>
        {state}
      </Txt>
    </Pressable>
  );
}

function Step({ n, title, id, children, top }: { n: number; title: string; id: string; children: ReactNode; top?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0, gap: space[3], position: 'relative', zIndex: top ? 30 : 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <View aria-hidden style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted }}>
          <Txt variant="bodyStrong">
            {n}
          </Txt>
        </View>
        <Txt variant="h4" nativeID={id}>
          {title}
        </Txt>
      </View>
      {children}
    </View>
  );
}

function BookingSteps({
  row = false,
  initialAttractionId,
  attractions,
  onBooked,
}: {
  /** wide screens: the three steps side by side */
  row?: boolean;
  initialAttractionId?: string;
  attractions: RequestState<Attraction[]>;
  onBooked: (passId: string) => void;
}) {
  const { colors } = useTheme();
  const slots = useMemo(() => upcomingSlots(6), []);
  const [attractionId, setAttractionId] = useState<string | null>(initialAttractionId ?? null);
  const [slot, setSlot] = useState(slots[0]?.start ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    if (!attractionId || !slot) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.buyPass(attractionId, slot);
      onBooked(created.passId);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      setError(ERROR_TEXT[code] ?? (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flexDirection: row ? 'row' : 'column', alignItems: row ? 'flex-start' : 'stretch', gap: space[6], padding: space[6], borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
      <Step n={1} title="Place" id="book-place" top>
        {attractions.status === 'loading' && <LoadingSkeleton blocks={[44, 44]} />}
        {attractions.status === 'error' && <Txt tone="danger">Can&apos;t load places.</Txt>}
        {attractions.status === 'success' && <PlacePicker places={attractions.data} value={attractionId} onChange={(id) => setAttractionId(id || null)} labelledBy="book-place" />}
      </Step>
      <Step n={2} title="Time (IST)" id="book-time">
        <Segmented label="Time slot" scroll segmentWidth={120} segments={slots.map((s) => ({ value: s.start, label: s.isCurrent ? `${s.label.slice(0, 5)} now` : s.label }))} value={slot} onChange={setSlot} />
      </Step>
      <Step n={3} title="Pay" id="book-pay">
        {error && (
          <Txt tone="danger" accessibilityRole="alert">
            {error}
          </Txt>
        )}
        <Button kind="cta" label="Demo payment · ₹0" icon={<CreditCard size={18} color={colors.onCta} />} onPress={pay} loading={busy} disabled={!attractionId || !slot} />
        <Txt variant="small" tone="subtle" style={{ minHeight: touch.min / 2 }}>
          No money moves and no card details are asked for.
        </Txt>
      </Step>
    </View>
  );
}
