import { QrCode } from 'lucide-react-native';
import { View } from 'react-native';
import { api, Button, istDay, istTime, palette, radius, space, Txt, usePolling, useTheme } from '@citypulse/shared';

/** Home widget: the visitor's next booked pass (from the BFF), or a call to action. */
export function ActivePassCard({ onBook }: { onBook: () => void }) {
  const { colors } = useTheme();
  const passes = usePolling((s) => api.myPasses(s), 10_000, []);
  const next =
    passes.status === 'success'
      ? passes.data
          .filter((p) => p.status === 'booked' && Date.parse(p.slotEnd) > Date.now())
          .sort((a, b) => Date.parse(a.slotStart) - Date.parse(b.slotStart))[0]
      : undefined;

  return (
    <View
      accessibilityLabel="Active city pass"
      style={{ backgroundColor: colors.primary, borderRadius: radius['2xl'], padding: space[6], gap: space[4] }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="eyebrow" color={palette.amber[300]}>
          Active city pass
        </Txt>
        <Txt variant="small" color={palette.emerald[100]}>
          Wallet
        </Txt>
      </View>
      <View style={{ gap: space[1] }}>
        <Txt variant="h2" tone="onPrimary">
          {next ? 'Ready to scan' : 'No pass yet'}
        </Txt>
        <Txt tone="onPrimaryAccent">
          {next
            ? `${istDay(next.slotStart)} · ${istTime(next.slotStart)}–${istTime(next.slotEnd)} IST`
            : passes.status === 'error'
              ? "Can't reach the server to check your passes."
              : 'Book a timed entry to get a QR pass for your slot.'}
        </Txt>
      </View>
      <Button
        kind="cta"
        label={next ? 'Show my QR pass' : 'Book timed entry'}
        icon={<QrCode size={18} color={colors.onCta} />}
        onPress={onBook}
      />
    </View>
  );
}
