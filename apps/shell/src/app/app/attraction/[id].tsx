import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ticket } from 'lucide-react-native';
import { View } from 'react-native';
import { PrimaryAction, useTheme } from '@citypulse/shared';
import { AttractionDetail } from '@citypulse/mfe-crowd-map';
import { PHOTOS } from '../../../photos';

export default function AttractionRoute() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={{ flex: 1 }}>
      <AttractionDetail
        id={String(id)}
        photos={PHOTOS}
        onBack={() => (router.canGoBack() ? router.back() : router.navigate('/app/explore'))}
        onOpen={(aid) => router.push({ pathname: '/app/attraction/[id]', params: { id: aid } })}
      />
      <PrimaryAction
        label="Book timed entry"
        icon={<Ticket size={18} color={colors.onCta} />}
        onPress={() => router.navigate({ pathname: '/app/pass', params: { attraction: String(id) } })}
      />
    </View>
  );
}
