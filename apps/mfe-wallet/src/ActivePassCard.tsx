import { QrCode } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, palette, radius, space, Txt, useTheme } from '@citypulse/shared';

/**
 * Home widget: the visitor's next pass. The tickets API isn't built yet, so this honestly
 * shows the "no pass" state with a call to action instead of a fake pass.
 */
export function ActivePassCard({ onBook }: { onBook: () => void }) {
  const { colors } = useTheme();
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
          No pass yet
        </Txt>
        <Txt tone="onPrimaryAccent">Book a timed entry to get a QR pass for your slot.</Txt>
      </View>
      <Button kind="cta" label="Book timed entry" icon={<QrCode size={18} color={colors.onCta} />} onPress={onBook} />
    </View>
  );
}
