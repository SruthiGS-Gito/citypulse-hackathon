import { useLocalSearchParams } from 'expo-router';
import { api } from '@citypulse/shared';
import { CrowdPulseScreen } from '@citypulse/mfe-crowd-map';
import { PHOTOS } from '../../photos';

/** Demo gate key from the git-ignored apps/shell/.env.local (same value as the BFF's GATE_API_KEY). */
const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';

export default function CrowdPulseRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <CrowdPulseScreen photos={PHOTOS} initialId={typeof id === 'string' ? id : undefined} onRunDemo={GATE_KEY ? () => api.demoScenario(GATE_KEY) : undefined} />;
}
