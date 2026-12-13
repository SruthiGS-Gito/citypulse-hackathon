import { useRouter } from 'expo-router';
import { Footprints, Headphones, MapPinned, ShieldCheck, Ticket, Activity, Search, Sparkles } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, CardGrid, CoverPhoto, MediaCard, space, Txt, useBreakpoint, useTheme } from '@citypulse/shared';
import { DemoDataChip, PublicPage } from '../components/Public';
import { PHOTOS } from '../photos';

const STEPS = [
  { icon: Search, title: 'Check', text: 'See how busy each museum, palace and garden is, in plain words: Quiet, Busy or Packed.' },
  { icon: MapPinned, title: 'Choose', text: 'Pick a quieter place nearby or a quieter time, then book a timed entry pass.' },
  { icon: Footprints, title: 'Go', text: 'Show the QR at the gate and listen to the audio walk as you go.' },
];

const FEATURES = [
  { icon: Activity, title: 'Live crowd levels', text: 'Levels come from gate scans over the last 45 minutes. In this demo the scans are simulated.' },
  { icon: Ticket, title: 'Timed entry', text: 'A pass for one place and one hour slot, with a single-use QR that refreshes every minute.' },
  { icon: Headphones, title: 'Audio walks', text: 'A four-stop walk around the museum compound, read aloud by your browser, with subtitles.' },
];

/** Public landing page at "/". The app itself lives under /app. */
export default function Landing() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isLaptop, isWide, width } = useBreakpoint();
  const hero = PHOTOS.find((p) => p.attractionId === 'napier-museum') ?? PHOTOS[0];

  const showHow = () => {
    // web: scroll to the section (nativeID becomes the element id)
    if (typeof document !== 'undefined') document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PublicPage wide>
      <View style={{ borderRadius: 24, overflow: 'hidden', minHeight: isLaptop ? 420 : 360, justifyContent: 'flex-end' }}>
        {hero && <CoverPhoto photo={hero} height="100%" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />}
        <View aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8,15,35,0.62)' }} />
        <View style={{ padding: isLaptop ? space[12] : space[6], gap: space[4], maxWidth: 720 }}>
          <Txt variant="display" accessibilityRole="header" color="#FFFFFF" style={{ fontSize: isWide ? 44 : width < 430 ? 26 : 32, lineHeight: isWide ? 50 : width < 430 ? 32 : 38 }}>
            See how busy Thiruvananthapuram's museums are before you go.
          </Txt>
          <Txt variant="h4" color="#E5E7EB">
            Pick a quieter place or time, book a timed entry, and take the audio walk.
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
            <Button label="Open CityPulse" onPress={() => router.navigate('/app')} />
            <Button label="See how it works" kind="neutral" onPress={showHow} />
          </View>
          {hero && (
            <Txt variant="small" color="#D1D5DB">
              Photo: {hero.author}, {hero.licence} (Wikimedia Commons)
            </Txt>
          )}
        </View>
      </View>

      <View style={{ gap: space[4] }} nativeID="how-it-works">
        <Txt variant="h2" accessibilityRole="header">
          How it works
        </Txt>
        <CardGrid columns={isLaptop ? 3 : 1}>
          {STEPS.map((s, i) => (
            <MediaCard
              key={s.title}
              title={`${i + 1}. ${s.title}`}
              eyebrow={<s.icon size={28} color={colors.accent} aria-hidden />}
            >
              <Txt tone="muted">{s.text}</Txt>
            </MediaCard>
          ))}
        </CardGrid>
      </View>

      <View style={{ gap: space[4] }}>
        <Txt variant="h2" accessibilityRole="header">
          What you get
        </Txt>
        <CardGrid columns={isLaptop ? 3 : 1}>
          {FEATURES.map((f) => (
            <MediaCard key={f.title} title={f.title} eyebrow={<f.icon size={28} color={colors.accent} aria-hidden />}>
              <Txt tone="muted">{f.text}</Txt>
            </MediaCard>
          ))}
        </CardGrid>
      </View>

      <View
        accessibilityLabel="Privacy and data"
        style={{
          flexDirection: isLaptop ? 'row' : 'column',
          gap: space[4],
          padding: space[6],
          borderRadius: 20,
          borderWidth: 1,
          borderColor: colors.glassBorder,
          backgroundColor: colors.glass,
        }}
      >
        <View style={{ flex: 1, flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
          <ShieldCheck size={24} color={colors.accent} aria-hidden />
          <View style={{ flex: 1, gap: space[1] }}>
            <Txt variant="h4">No accounts, no personal data</Txt>
            <Txt tone="muted">No sign-up and no name, email or phone number. Crowd data counts entries, not people.</Txt>
          </View>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
          <Sparkles size={24} color={colors.accent} aria-hidden />
          <View style={{ flex: 1, gap: space[1] }}>
            <Txt variant="h4">Simulated data in this demo</Txt>
            <Txt tone="muted">Crowd levels come from simulated gate scans, and every simulated value is labelled.</Txt>
            <DemoDataChip />
          </View>
        </View>
      </View>
    </PublicPage>
  );
}
