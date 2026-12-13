import { useRouter } from 'expo-router';
import { AudioScreen } from '@citypulse/mfe-audio-guide';

export default function AudioRoute() {
  const router = useRouter();
  return <AudioScreen onOpenWalk={(walkId) => router.navigate({ pathname: '/app/audio/[walkId]', params: { walkId } })} />;
}
