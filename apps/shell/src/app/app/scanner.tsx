import { ScrollView } from 'react-native';
import { space, useBreakpoint } from '@citypulse/shared';
import { GateScanner } from '../../components/GateScanner';

export default function ScannerRoute() {
  const { isLaptop } = useBreakpoint();
  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[12] }}>
      <GateScanner />
    </ScrollView>
  );
}
