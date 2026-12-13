import { useRouter } from 'expo-router';
import { api, istTime } from '@citypulse/shared';
import { HomeScreen } from '@citypulse/mfe-crowd-map';
import { PHOTOS } from '../../photos';
import { useNextPass } from '../../useNextPass';

/** Demo gate key from the git-ignored apps/shell/.env.local (same value as the BFF's GATE_API_KEY). */
const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';

/** Composition happens here in the shell: the Crowd & Map MFE gets photos and callbacks. */
export default function HomeRoute() {
  const router = useRouter();
  const { next } = useNextPass();
  return (
    <HomeScreen
      photos={PHOTOS}
      onGetEntry={(id) => router.navigate({ pathname: '/app/pass', params: { attraction: id } })}
      onRunDemo={GATE_KEY ? () => api.demoScenario(GATE_KEY) : undefined}
      nextPass={next ? { label: `${istTime(next.slotStart)}–${istTime(next.slotEnd)} IST`, onShow: () => router.navigate('/app/pass') } : undefined}
      onOpenAttraction={(id) => router.navigate({ pathname: '/app/attraction/[id]', params: { id } })}
      onOpenPass={() => router.navigate('/app/pass')}
      onOpenAudio={() => router.navigate('/app/audio')}
      onOpenPlan={() => router.navigate('/app/plan')}
      onOpenExplore={() => router.navigate('/app/explore')}
    />
  );
}
