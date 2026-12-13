import { useLocalSearchParams } from 'expo-router';
import { CrowdPulseScreen } from '@citypulse/mfe-crowd-map';

export default function CrowdPulseRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <CrowdPulseScreen initialId={typeof id === 'string' ? id : undefined} />;
}
