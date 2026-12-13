import { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  ago,
  api,
  ApiError,
  crowdStyle,
  InfoButton,
  istTime,
  radius,
  space,
  StatusWord,
  Txt,
  useBreakpoint,
  useNow,
  usePolling,
  useTheme,
  type CrowdLevel,
  type ReportWord,
} from '@citypulse/shared';

const WORDS: { word: ReportWord; label: string; level: CrowdLevel }[] = [
  { word: 'quiet', label: 'Quiet', level: 'green' },
  { word: 'busy', label: 'Busy', level: 'amber' },
  { word: 'packed', label: 'Packed', level: 'red' },
];

const ERROR_TEXT: Record<string, string> = {
  ALREADY_REPORTED: 'You already reported this place. You can report it again after 30 minutes.',
  RATE_LIMITED: 'Too many reports from this connection. Try again in a minute.',
  NOT_FOUND: "This place can't take reports.",
  REPORTS_UNAVAILABLE: "Reports aren't available right now. Try again shortly.",
  NETWORK: "You're offline or the server can't be reached. Nothing was sent.",
  SERVER_MISCONFIGURED: "The server isn't set up for reports yet.",
};

/**
 * "Report crowd" (D36): a visitor says Quiet, Busy or Packed. One word only: no photo is taken,
 * uploaded or stored; no location; the server stamps the time. Reports expire after 45 minutes
 * and appear next to the gate-scan level as "Visitors say", never mixed into it.
 */
export function ReportCrowd({ attractionId, placeName }: { attractionId: string; placeName: string }) {
  const { colors, name } = useTheme();
  const { isLaptop } = useBreakpoint();
  const now = useNow(15_000);
  const list = usePolling((s) => api.crowdReports(attractionId, s), 15_000, [attractionId]);
  const [sending, setSending] = useState<ReportWord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentUntil, setSentUntil] = useState<string | null>(null);

  const send = async (word: ReportWord) => {
    setSending(word);
    setError(null);
    try {
      const r = await api.reportCrowd(attractionId, word);
      setSentUntil(r.expiresAt);
      list.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      setError(ERROR_TEXT[code] ?? 'Something went wrong. Nothing was saved.');
    } finally {
      setSending(null);
    }
  };

  const summary =
    list.status === 'success' && list.data.count > 0 && list.data.summary ? (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
        <Txt variant="small" tone="muted">
          Visitors say
        </Txt>
        <StatusWord level={list.data.summary} />
        <Txt variant="small" tone="subtle">
          {`${list.data.count} ${list.data.count === 1 ? 'report' : 'reports'}, latest ${ago(Date.parse(list.data.latestAt!), now)}`}
        </Txt>
      </View>
    ) : list.status === 'error' ? (
      <Txt variant="small" tone="muted">
        Visitor reports can&apos;t be loaded right now.
      </Txt>
    ) : null;

  return (
    <View style={{ gap: space[4], padding: space[6], borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
        <Txt variant="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>
          How busy is {placeName}?
        </Txt>
        <InfoButton label="About visitor reports" align="left">
          <Txt variant="h4">About visitor reports</Txt>
          <Txt variant="small" tone="muted">
            Just one word. No photo is taken or uploaded, no location is sent, and we don&apos;t store who you are. The
            server records the time; your report disappears after 45 minutes.
          </Txt>
          <Txt variant="small" tone="muted">
            Reports are shown next to the gate-scan level, never mixed into it. One report per place every 30 minutes.
          </Txt>
        </InfoButton>
      </View>
      <View role="group" aria-label={`How busy is ${placeName} right now?`} style={{ flexDirection: isLaptop ? 'row' : 'column', gap: space[3] }}>
        {WORDS.map((w) => {
          const c = crowdStyle(w.level);
          return (
            <Pressable
              key={w.word}
              accessibilityRole="button"
              accessibilityLabel={`Report ${w.label}`}
              accessibilityState={{ disabled: sending !== null, busy: sending === w.word }}
              disabled={sending !== null}
              onPress={() => send(w.word)}
              style={(st) => ({
                flex: isLaptop ? 1 : undefined,
                flexBasis: isLaptop ? 0 : undefined,
                height: 64,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: space[3],
                borderRadius: radius.control,
                borderWidth: 2,
                borderColor: c.badge[name].border,
                backgroundColor: (st as { hovered?: boolean }).hovered ? c.badge[name].bg : colors.surface,
                opacity: sending !== null && sending !== w.word ? 0.6 : 1,
              })}
            >
              <View aria-hidden style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.fill[name].solid }} />
              <Txt variant="h3" color={c.badge[name].text}>
                {sending === w.word ? 'Sending…' : w.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      {sentUntil && (
        <Txt accessibilityRole="alert" tone="muted">
          {`Thanks. Your report shows until ${istTime(sentUntil)} IST, then it expires.`}
        </Txt>
      )}
      {error && (
        <Txt tone="danger" accessibilityRole="alert">
          {error}
        </Txt>
      )}
      {summary}
      <Txt variant="small" tone="subtle">
        One word only. No photo, no location.
      </Txt>
    </View>
  );
}
