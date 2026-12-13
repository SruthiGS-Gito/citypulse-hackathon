import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAudioPlayer } from '@citypulse/mfe-audio-guide';
import { ExploreScreen } from '@citypulse/mfe-crowd-map';
import { PHOTOS } from '../../photos';

export default function ExploreRoute() {
  const router = useRouter();
  const player = useAudioPlayer();
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <ExploreScreen
      initialId={typeof id === 'string' ? id : undefined}
      photos={PHOTOS}
      onOpenDetails={(aid) => router.navigate({ pathname: '/app/attraction/[id]', params: { id: aid } })}
      listenIds={player.stops.map((s) => s.attractionId)}
      onListen={(aid) => player.listenTo(aid)}
      onOpenAudio={() => router.navigate('/app/audio')}
      onBookPass={(aid) => router.navigate({ pathname: '/app/pass', params: { attraction: aid } })}
    />
  );
}
