import { useLocalSearchParams, useRouter } from 'expo-router';
import { WalkScreen } from '@citypulse/mfe-audio-guide';

export default function WalkRoute() {
  const { walkId } = useLocalSearchParams<{ walkId: string }>();
  const router = useRouter();
  return <WalkScreen walkId={String(walkId)} onBack={() => router.navigate('/app/audio')} />;
}
