import { usePathname, useRouter } from 'expo-router';
import { useBreakpoint } from '@citypulse/shared';
import { MiniPlayer } from '@citypulse/mfe-audio-guide';

/**
 * Persistent mini player from the Audio Guide module, docked below the page content (it never
 * covers it). On wide screens "expand" opens the Now playing page inside the shell; on phones it
 * opens the full-screen player.
 */
export function MiniPlayerDock() {
  const router = useRouter();
  const { isLaptop } = useBreakpoint();
  // the Now playing page already shows every control
  if (usePathname() === '/app/audio/now' && isLaptop) return null;
  return <MiniPlayer onExpand={isLaptop ? () => router.navigate('/app/audio/now') : undefined} />;
}
