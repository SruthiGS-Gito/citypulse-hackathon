import { useRouter } from 'expo-router';
import { Page } from '@citypulse/shared';
import { NowPlaying } from '@citypulse/mfe-audio-guide';

/** Now playing, inside the app shell (sidebar and top bar stay). Wide screens open this page. */
export default function NowPlayingRoute() {
  const router = useRouter();
  return (
    <Page>
      <NowPlaying onBrowse={() => router.navigate('/app/audio')} />
    </Page>
  );
}
