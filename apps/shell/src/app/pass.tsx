import { ScrollView } from 'react-native';
import { space } from '@citypulse/shared';
import { PassScreen } from '@citypulse/mfe-wallet';

export default function PassRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <PassScreen />
    </ScrollView>
  );
}
