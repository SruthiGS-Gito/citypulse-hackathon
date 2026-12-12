import { ScrollView } from 'react-native';
import { ComingSoon, space } from '@citypulse/shared';

export default function SystemRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <ComingSoon
        demo
        title="System view"
        module="Demo tools"
        note="Will show real scan latency, cache hit/miss and alerts from the BFF metrics. Nothing here is faked."
      />
    </ScrollView>
  );
}
