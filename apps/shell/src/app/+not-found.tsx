import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, space, Txt } from '@citypulse/shared';
import { PublicPage } from '../components/Public';

export default function NotFound() {
  const router = useRouter();
  return (
    <PublicPage>
      <View style={{ gap: space[3], paddingVertical: space[12] }}>
        <Txt variant="display" accessibilityRole="header">
          Page not found
        </Txt>
        <Txt tone="muted">This address doesn’t match any page in CityPulse.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
          <Button label="Open CityPulse" onPress={() => router.navigate('/app')} />
          <Button label="Help center" kind="neutral" onPress={() => router.navigate('/help')} />
        </View>
      </View>
    </PublicPage>
  );
}
