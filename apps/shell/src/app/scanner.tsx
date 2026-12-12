import { ScrollView } from 'react-native';
import { ComingSoon, space } from '@citypulse/shared';

export default function ScannerRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <ComingSoon
        demo
        title="Gate scanner"
        module="Demo tools"
        note="Will call the real POST /api/v1/gate/scan and show accepted/rejected results with real latency. Simulated traffic is labelled."
      />
    </ScrollView>
  );
}
