import { useRouter } from 'expo-router';
import { HomeScreen } from '@citypulse/mfe-crowd-map';
import { ActivePassCard } from '@citypulse/mfe-wallet';

/** Composition happens here in the shell: Crowd & Map's Home + Wallet's pass widget. */
export default function HomeRoute() {
  const router = useRouter();
  return (
    <HomeScreen
      passSlot={<ActivePassCard onBook={() => router.navigate('/pass')} />}
      onOpenAttraction={(id) => router.navigate({ pathname: '/explore', params: { id } })}
    />
  );
}
