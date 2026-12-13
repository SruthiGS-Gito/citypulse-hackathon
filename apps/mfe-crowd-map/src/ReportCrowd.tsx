import { Megaphone, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import {
  ago,
  api,
  ApiError,
  Button,
  CrowdBadge,
  crowdStyle,
  GlassCard,
  istTime,
  space,
  Txt,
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
  const { colors } = useTheme();
  const now = useNow(15_000);
  const list = usePolling((s) => api.crowdReports(attractionId, s), 15_000, [attractionId]);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState<ReportWord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentUntil, setSentUntil] = useState<string | null>(null);

  const send = async (word: ReportWord) => {
    setSending(word);
    setError(null);
    try {
      const r = await api.reportCrowd(attractionId, word);
      setSentUntil(r.expiresAt);
      setOpen(false);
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
        <Txt variant="bodyStrong">Visitors say</Txt>
        <CrowdBadge level={list.data.summary} size="sm" />
        <Txt variant="small" tone="subtle">
          {`${list.data.count} ${list.data.count === 1 ? 'report' : 'reports'}, latest ${ago(Date.parse(list.data.latestAt!), now)}`}
        </Txt>
      </View>
    ) : list.status === 'success' ? (
      <Txt tone="muted">No recent visitor reports (last 45 minutes).</Txt>
    ) : list.status === 'error' ? (
      <Txt tone="muted">Visitor reports can't be loaded right now.</Txt>
    ) : (
      <Txt tone="subtle">Loading visitor reports…</Txt>
    );

  return (
    <GlassCard style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Megaphone size={20} color={colors.accent} aria-hidden />
        <Txt variant="h3" accessibilityRole="header">
          Report crowd
        </Txt>
      </View>
      {summary}

      {sentUntil && (
        <Txt accessibilityRole="alert" tone="muted">
          {`Thanks. Your report shows until ${istTime(sentUntil)} IST, then it expires.`}
        </Txt>
      )}

      {!open ? (
        <Button
          kind="neutral"
          label={`How busy is ${placeName}?`}
          onPress={() => {
            setOpen(true);
            setError(null);
          }}
          style={{ alignSelf: 'flex-start' }}
        />
      ) : (
        <View style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
            <ShieldCheck size={18} color={colors.accent} aria-hidden />
            <Txt variant="small" tone="muted" style={{ flex: 1 }}>
              Just one word. No photo is taken or uploaded, no location is sent, and we don't store
              who you are. The server records the time; your report disappears after 45 minutes.
            </Txt>
          </View>
          <View role="group" aria-label={`How busy is ${placeName} right now?`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {WORDS.map((w) => (
              <Button
                key={w.word}
                kind="neutral"
                label={w.label}
                accessibilityLabel={`${w.label}: ${crowdStyle(w.level).word}`}
                icon={<LevelDot level={w.level} />}
                loading={sending === w.word}
                disabled={sending !== null}
                onPress={() => send(w.word)}
              />
            ))}
            <Button kind="neutral" label="Cancel" disabled={sending !== null} onPress={() => setOpen(false)} />
          </View>
        </View>
      )}

      {error && (
        <Txt tone="danger" accessibilityRole="alert">
          {error}
        </Txt>
      )}
      <Txt variant="caption" tone="subtle">
        Shown next to gate scans, not mixed into the crowd level. One report per place every 30 minutes.
      </Txt>
    </GlassCard>
  );
}

function LevelDot({ level }: { level: CrowdLevel }) {
  const { name } = useTheme();
  return <View aria-hidden style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: crowdStyle(level).fill[name].solid }} />;
}
