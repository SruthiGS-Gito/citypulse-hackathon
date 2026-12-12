import { CircleCheck, CircleX, Clock, Copy, WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import QRCode from 'react-qr-code';
import {
  api,
  ApiError,
  istDay,
  istTime,
  palette,
  radius,
  space,
  Txt,
  useNow,
  useTheme,
  type Pass,
  type QrToken,
} from '@citypulse/shared';

/** The token lives 60 s (server side); we fetch a fresh one every 30 s so it never lapses. */
const REFRESH_MS = 30_000;
const EARLY_ENTRY_MS = 15 * 60_000;

type View_ = 'valid' | 'used' | 'expired' | 'cancelled';

function baseState(pass: Pass, now: number): View_ {
  if (pass.status === 'used') return 'used';
  if (pass.status === 'cancelled') return 'cancelled';
  if (Date.parse(pass.slotEnd) <= now) return 'expired';
  return 'valid';
}

/**
 * Boarding-pass style card for one pass: a REAL scannable QR of the signed token, the slot,
 * a token-expiry countdown and a refresh countdown. States: valid, used, expired, cancelled,
 * plus "offline" when refreshing fails (the last token is kept and may expire).
 */
export function BoardingPass({ pass, attractionName }: { pass: Pass; attractionName: string }) {
  const { colors } = useTheme();
  const now = useNow(1000);
  const [qr, setQr] = useState<QrToken | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [override, setOverride] = useState<View_ | null>(null);
  const [offline, setOffline] = useState(false);
  const [copied, setCopied] = useState(false);
  const state = override ?? baseState(pass, now);
  const live = state === 'valid';
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    setQr(null);
    setOverride(null);
    setOffline(false);
  }, [pass.passId]);

  useEffect(() => {
    if (!live) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      try {
        const t = await api.qr(pass.passId, ctrl.current.signal);
        setQr(t);
        setFetchedAt(Date.now());
        setOffline(false);
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        const code = e instanceof ApiError ? e.code : 'NETWORK';
        if (code === 'ALREADY_USED') setOverride('used');
        else if (code === 'PASS_EXPIRED') setOverride('expired');
        else if (code === 'PASS_CANCELLED') setOverride('cancelled');
        else setOffline(true); // keep the last token; banner says it may expire
      }
      timer = setTimeout(refresh, REFRESH_MS);
    };
    refresh();
    return () => {
      clearTimeout(timer);
      ctrl.current?.abort();
    };
  }, [pass.passId, live]);

  const expiresIn = qr ? Math.max(0, qr.expiresAt - Math.floor(now / 1000)) : 0;
  const refreshIn = Math.max(0, Math.ceil((fetchedAt + REFRESH_MS - now) / 1000));
  const entryOpens = Date.parse(pass.slotStart) - EARLY_ENTRY_MS;
  const tokenDead = qr !== null && expiresIn === 0;

  const tone = {
    valid: { label: 'Valid', icon: CircleCheck, color: palette.emerald[600] },
    used: { label: 'Used', icon: CircleCheck, color: colors.textMuted },
    expired: { label: 'Expired', icon: Clock, color: colors.danger },
    cancelled: { label: 'Cancelled', icon: CircleX, color: colors.danger },
  }[state];
  const StatusIcon = tone.icon;

  const copy = async () => {
    if (!qr || Platform.OS !== 'web') return;
    try {
      await navigator.clipboard.writeText(qr.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the scanner can still pick the pass from its list */
    }
  };

  return (
    <View
      accessibilityLabel={`City pass for ${attractionName}, ${tone.label}`}
      style={{
        borderRadius: radius['2xl'],
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {/* Header strip */}
      <View style={{ backgroundColor: colors.primary, padding: space[5], gap: space[1] }}>
        <Txt variant="eyebrow" color={palette.amber[300]}>
          CityPulse timed entry
        </Txt>
        <Txt variant="h2" tone="onPrimary">
          {attractionName}
        </Txt>
        <Txt tone="onPrimaryAccent">
          {istDay(pass.slotStart)} · {istTime(pass.slotStart)}–{istTime(pass.slotEnd)} IST
        </Txt>
      </View>

      {/* Perforation */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -10 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.background, marginLeft: -10 }} />
        <View style={{ flex: 1, borderBottomWidth: 2, borderStyle: 'dashed', borderColor: colors.border, marginBottom: 9 }} />
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.background, marginRight: -10 }} />
      </View>

      <View style={{ padding: space[5], gap: space[4], alignItems: 'center' }}>
        <View
          accessibilityRole="text"
          accessibilityLabel={`Pass status: ${tone.label}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space[1.5], alignSelf: 'stretch', justifyContent: 'center' }}
        >
          <StatusIcon size={18} color={tone.color} aria-hidden />
          <Txt variant="bodyStrong" color={tone.color}>
            {tone.label}
          </Txt>
        </View>

        {live && qr && (
          <View
            accessible
            accessibilityLabel="QR code for this pass. Show it at the gate."
            style={{
              padding: space[4],
              backgroundColor: '#FFFFFF', // QR needs dark-on-light with a quiet zone, in both themes
              borderRadius: radius.xl,
              opacity: tokenDead ? 0.25 : 1,
            }}
          >
            <QRCode value={qr.token} size={208} level="M" bgColor="#FFFFFF" fgColor="#0C0A09" />
          </View>
        )}
        {live && !qr && !offline && (
          <View style={{ width: 240, height: 240, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted }} accessibilityLabel="Loading QR code" />
        )}

        {live && offline && (
          <View
            accessibilityRole="alert"
            style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', padding: space[3], borderRadius: radius.lg, backgroundColor: colors.dangerSurface }}
          >
            <WifiOff size={16} color={colors.danger} aria-hidden />
            <Txt variant="small" tone="danger">
              Offline: can't refresh the QR. {qr ? 'The last code may expire.' : 'Reconnect to show your code.'}
            </Txt>
          </View>
        )}

        {live && qr && (
          <View style={{ alignItems: 'center', gap: space[1] }}>
            <Txt variant="small" tone={tokenDead ? 'danger' : 'muted'}>
              {tokenDead ? 'Code expired, refreshing…' : `Code expires in ${expiresIn} s`}
              {!offline && !tokenDead ? ` · refreshes in ${refreshIn} s` : ''}
            </Txt>
            {now < entryOpens && (
              <Txt variant="small" tone="subtle">
                Gate opens at {istTime(entryOpens)} IST (15 min before your slot)
              </Txt>
            )}
          </View>
        )}

        {state === 'used' && <Txt tone="muted">Scanned at the gate. Enjoy your visit.</Txt>}
        {state === 'expired' && <Txt tone="muted">This slot has ended. Book a new one below.</Txt>}
        {state === 'cancelled' && <Txt tone="muted">This pass was cancelled.</Txt>}

        <View style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space[2] }}>
          <Txt variant="small" tone="subtle">
            {pass.payment.ref} · ₹{(pass.payment.amountPaise / 100).toFixed(0)} · demo payment
          </Txt>
          {live && qr && Platform.OS === 'web' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy pass token for the demo gate scanner"
              onPress={copy}
              style={{ flexDirection: 'row', gap: space[1], alignItems: 'center', minHeight: 32 }}
            >
              <Copy size={14} color={colors.textMuted} aria-hidden />
              <Txt variant="small" tone="muted">
                {copied ? 'Copied' : 'Copy token (demo)'}
              </Txt>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
