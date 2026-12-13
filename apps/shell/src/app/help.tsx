import { Search } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Disclosure, PageHeader, radius, space, Txt, useTheme } from '@citypulse/shared';
import { PublicPage } from '../components/Public';

const FAQ: { q: string; a: string }[] = [
  {
    q: 'What do Quiet, Busy and Packed mean?',
    a: 'They compare the entries in the last 45 minutes with how many people a place can hold: Quiet below 60 %, Busy from 60 %, Packed from 85 %. Each level also has its own icon, not only a colour.',
  },
  { q: 'Why does a place say "No live data"?', a: 'No gate scan arrived there in the last 45 minutes, so we show nothing rather than an old number.' },
  { q: 'Is the crowd data real?', a: 'Not in this demo. Entries come from simulated gate scans. The "Demo data" chip at the top of the app says so, and its (i) explains more.' },
  {
    q: 'How does the timed pass work?',
    a: 'Search for a place, pick a one-hour slot and confirm with the demo payment (no money moves). The pass shows a QR code that refreshes every 30 seconds and works once, in its slot, at that place.',
  },
  { q: 'What are +1 h, +2 h and +3 h?', a: 'A rough guess for later today, based on passes already booked and the demo history for that hour. It is not a forecast you should rely on.' },
  {
    q: 'Why does the audio voice sound different on my device?',
    a: 'The walk is read aloud by your browser’s own voice, not a recording. Change the voice and speed with the gear button in the player. Microsoft Edge usually has the most natural voices.',
  },
  { q: 'Do I need an account?', a: 'No. There is no sign-in. Your passes are linked to a random id kept in this browser.' },
  { q: 'Directions open Google Maps. Why?', a: 'We send only the place name to Google Maps, which finds the place and the route. We do not send your location.' },
  { q: 'Can I tell you how busy a place is?', a: 'Yes. On CrowdPulse, tap Quiet, Busy or Packed. Only that one word is kept, for 45 minutes. No photo, no location.' },
];

const norm = (s: string) => s.toLowerCase();

/** Help center: a short searchable FAQ, one fold-open answer per question. */
export default function Help() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const words = norm(q).split(/\s+/).filter(Boolean);
  const shown = FAQ.filter((f) => words.every((w) => norm(f.q + ' ' + f.a).includes(w)));
  return (
    <PublicPage>
      <PageHeader title="Help center" subtitle="Short answers about how CityPulse works" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 48, paddingHorizontal: space[4], borderRadius: radius.control, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceMuted }}>
        <Search size={18} color={colors.textMuted} aria-hidden />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search the questions, e.g. pass or audio"
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel="Search help"
          style={{ flex: 1, minHeight: 46, color: colors.text, fontSize: 16, outlineStyle: 'none' } as object}
        />
      </View>
      <Txt variant="small" tone="muted" accessibilityLiveRegion="polite">
        {shown.length === FAQ.length ? `${FAQ.length} questions` : `${shown.length} of ${FAQ.length} questions match`}
      </Txt>
      <View style={{ gap: space[3] }}>
        {shown.length === 0 ? (
          <Txt tone="muted">No question matches “{q.trim()}”. Try a shorter word.</Txt>
        ) : (
          shown.map((f) => (
            <Disclosure key={f.q} title={f.q}>
              <Txt style={{ paddingHorizontal: space[3] }}>{f.a}</Txt>
            </Disclosure>
          ))
        )}
      </View>
    </PublicPage>
  );
}
