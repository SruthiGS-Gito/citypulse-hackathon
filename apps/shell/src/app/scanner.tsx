import { ScrollView } from 'react-native';
import { space } from '@citypulse/shared';
import { GateScanner } from '../components/GateScanner';

export default function ScannerRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[12] }}>
      <GateScanner />
    </ScrollView>
  );
}
