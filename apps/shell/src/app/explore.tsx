import { ScrollView } from 'react-native';
import { space } from '@citypulse/shared';
import { ExploreScreen } from '@citypulse/mfe-crowd-map';

export default function ExploreRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <ExploreScreen />
    </ScrollView>
  );
}
