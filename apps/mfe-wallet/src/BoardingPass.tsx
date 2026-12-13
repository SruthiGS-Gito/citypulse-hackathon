import { Activity, CircleCheck, CircleX, Clock, Copy, WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import QRCode from 'react-qr-code';
import {
  api,
  ApiError,
  crowdNoData,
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
export function BoardingPass({
  pass,
  attractionName,
  split = false,
  aside,
}: {
  pass: Pass;
  attractionName: string;
  /** two columns (wide screens) */
  split?: boolean;
  /** shown under the details in the right column when split */
  aside?: ReactNode;
}) {
  const { colors, name } = useTheme();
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

  const off = crowdNoData.badge[name];
  const bad = { bg: colors.dangerSurface, text: colors.danger, border: colors.danger };
  const tone = {
    valid: { label: 'Active', icon: CircleCheck, b: off },
    used: { label: 'Used', icon: CircleCheck, b: off },
    expired: { label: 'Expired', icon: Clock, b: bad },
    cancelled: { label: 'Cancelled', icon: CircleX, b: bad },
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

  const startsIn = Date.parse(pass.slotStart) - now;
  const countdown =
    state !== 'valid'
      ? null
      : startsIn > 0
        ? `Starts in ${fmtDuration(startsIn)}`
        : `Ends in ${fmtDuration(Date.parse(pass.slotEnd) - now)}`;

  const top = (
      <View style={{ padding: space[6], gap: space[4], alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Activity size={18} color={colors.textMuted} aria-hidden />
            <Txt variant="small" tone="muted" style={{ letterSpacing: 2, fontWeight: '700' }}>
              CITYPASS
            </Txt>
          </View>
          <View
            accessibilityRole="text"
            accessibilityLabel={`Pass status: ${tone.label}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], height: 28, paddingHorizontal: space[3], borderRadius: radius.full, backgroundColor: tone.b.bg, borderWidth: 1, borderColor: tone.b.border }}
          >
            <StatusIcon size={14} color={tone.b.text} aria-hidden />
            <Txt variant="small" color={tone.b.text} style={{ fontWeight: '700' }}>
              {tone.label}
            </Txt>
          </View>
        </View>

        {live && qr && (
          <View
            accessible
            accessibilityLabel="QR code for this pass. Show it at the gate."
            style={{ padding: space[4], backgroundColor: palette.white, borderRadius: radius.control, opacity: tokenDead ? 0.25 : 1 }}
          >
            <QRCode value={qr.token} size={232} level="M" bgColor={palette.white} fgColor={palette.navy[950]} />
          </View>
        )}
        {live && !qr && !offline && <View style={{ width: 264, height: 264, borderRadius: radius.control, backgroundColor: colors.surfaceMuted }} accessibilityLabel="Loading QR code" />}
        {!live && (
          <View style={{ width: 264, height: 160, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted, padding: space[4] }}>
            <Txt tone="muted" style={{ textAlign: 'center' }}>
              {state === 'used' ? 'Scanned at the gate. Enjoy your visit.' : state === 'expired' ? 'This slot has ended.' : 'This pass was cancelled.'}
            </Txt>
          </View>
        )}

        {live && offline && (
          <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', padding: space[3], borderRadius: radius.control, backgroundColor: colors.dangerSurface }}>
            <WifiOff size={16} color={colors.danger} aria-hidden />
            <Txt variant="small" tone="danger">
              Offline: can&apos;t refresh the code. {qr ? 'The last code may expire.' : 'Reconnect to show your code.'}
            </Txt>
          </View>
        )}
        {live && qr && (
          <Txt variant="small" tone={tokenDead ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
            {tokenDead ? 'Code expired, refreshing…' : `New code in ${offline ? expiresIn : refreshIn} s`}
          </Txt>
        )}
      </View>
  );
  const details = (
      <View style={{ padding: space[6], paddingTop: space[4], gap: space[1] }}>
        <Txt variant="h3" accessibilityRole="header">
          {attractionName}
        </Txt>
        <Txt tone="muted">
          {istDay(pass.slotStart)} · {istTime(pass.slotStart)}–{istTime(pass.slotEnd)} IST
        </Txt>
        {countdown && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], marginTop: space[2] }}>
            <Clock size={16} color={colors.text} aria-hidden />
            <Txt variant="bodyStrong">
              {countdown}
            </Txt>
          </View>
        )}
        {live && now < entryOpens && (
          <Txt variant="small" tone="muted">
            Gate opens at {istTime(entryOpens)} IST
          </Txt>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space[2], marginTop: space[2] }}>
          <Txt variant="small" tone="subtle">
            {pass.payment.ref} · demo payment
          </Txt>
          {live && qr && Platform.OS === 'web' && (
            <Pressable accessibilityRole="button" accessibilityLabel="Copy pass code for the demo gate scanner" onPress={copy} style={{ flexDirection: 'row', gap: space[1], alignItems: 'center', minHeight: 44 }}>
              <Copy size={14} color={colors.textMuted} aria-hidden />
              <Txt variant="small" tone="muted">
                {copied ? 'Copied' : 'Copy code (demo)'}
              </Txt>
            </Pressable>
          )}
        </View>
      </View>
  );
  const shell = { borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const;

  // Wide screens: the ticket (status, QR, refresh countdown) on the left; place, slot, starts-in,
  // code and Copy on the right, with `aside` (e.g. "Book another time") under them.
  if (split) {
    return (
      <View style={{ flexDirection: 'row', gap: space[6], alignItems: 'flex-start' }}>
        <View accessibilityLabel={`City pass for ${attractionName}, ${tone.label}`} style={[shell, { width: 320 }]}>
          {top}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: space[4] }}>
          <View style={shell}>{details}</View>
          {aside}
        </View>
      </View>
    );
  }

  return (
    <View accessibilityLabel={`City pass for ${attractionName}, ${tone.label}`} style={shell}>
      {top}
      {/* Perforation */}
      <View aria-hidden style={{ height: 24, justifyContent: 'center' }}>
        <View style={{ marginHorizontal: space[4], borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.border }} />
        <View style={{ position: 'absolute', left: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }} />
        <View style={{ position: 'absolute', right: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }} />
      </View>

      {details}
    </View>
  );
}

function fmtDuration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000));
  if (min < 1) return 'under a minute';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}
