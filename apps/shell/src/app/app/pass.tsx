import { useLocalSearchParams } from 'expo-router';
import { Page } from '@citypulse/shared';
import { PassScreen } from '@citypulse/mfe-wallet';

export default function PassRoute() {
  const { attraction } = useLocalSearchParams<{ attraction?: string }>();
  const pre = typeof attraction === 'string' ? attraction : undefined;
  return (
    <Page>
      <PassScreen key={pre ?? 'none'} initialAttractionId={pre} />
    </Page>
  );
}
