import { ScrollView } from 'react-native';
import { space } from '@citypulse/shared';
import { AudioScreen } from '@citypulse/mfe-audio-guide';

export default function AudioRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <AudioScreen />
    </ScrollView>
  );
}
