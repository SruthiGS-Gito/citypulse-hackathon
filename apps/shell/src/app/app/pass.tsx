import { useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';
import { space, useBreakpoint } from '@citypulse/shared';
import { PassScreen } from '@citypulse/mfe-wallet';

export default function PassRoute() {
  const { isLaptop } = useBreakpoint();
  const { attraction } = useLocalSearchParams<{ attraction?: string }>();
  const pre = typeof attraction === 'string' ? attraction : undefined;
  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[12] }}>
      <PassScreen key={pre ?? 'none'} initialAttractionId={pre} />
    </ScrollView>
  );
}
