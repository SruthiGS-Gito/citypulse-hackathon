import { Slot } from 'expo-router';
import { AudioPlayerProvider } from '@citypulse/mfe-audio-guide';
import { AppShell } from '../../components/AppShell';
import { PHOTOS } from '../../photos';

/** The app (everything under /app): the audio player sits above every page so audio keeps
 * playing while you navigate; the shell draws the sidebar or tabs, top bar and mini player. */
export default function AppLayout() {
  return (
    <AudioPlayerProvider photos={PHOTOS}>
      <AppShell>
        <Slot />
      </AppShell>
    </AudioPlayerProvider>
  );
}
