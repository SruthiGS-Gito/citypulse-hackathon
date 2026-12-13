import { useState } from 'react';
import { Linking, Platform, ScrollView, View } from 'react-native';
import {
  brand,
  Button,
  Chip,
  GlassCard,
  resetHolderId,
  resetSettings,
  SimulatedChip,
  space,
  Txt,
  useBreakpoint,
  useSettings,
  type Appearance,
} from '@citypulse/shared';
import { bestVoice, clearSavedAudio, previewVoice, RATES, useVoices, voiceScore } from '@citypulse/mfe-audio-guide';
import { PHOTOS } from '../../photos';

const APPEARANCE: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Settings: every control here changes something real, and is kept on this device only. */
export default function SettingsRoute() {
  const { isLaptop } = useBreakpoint();
  const [s, update] = useSettings();
  const [done, setDone] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[12], gap: space[5], maxWidth: 760, width: '100%' }}>
      <View style={{ gap: space[1] }}>
        <Txt variant="display" accessibilityRole="header">
          Settings
        </Txt>
        <Txt tone="muted">Saved on this device only. Nothing here is sent to the server.</Txt>
      </View>

      <Section title="Appearance" labelId="set-appearance">
        <ChipRow labelId="set-appearance">
          {APPEARANCE.map((a) => (
            <Chip key={a.value} label={a.label} selected={s.appearance === a.value} onPress={() => update({ appearance: a.value })} />
          ))}
        </ChipRow>
      </Section>

      <Section title="Language" labelId="set-language">
        <ChipRow labelId="set-language">
          <Chip label="English" selected={s.language === 'en'} onPress={() => update({ language: 'en' })} />
        </ChipRow>
        <Txt variant="small" tone="subtle">
          Malayalam: needs review. It stays off until a person has checked the translation and a Malayalam voice is available.
        </Txt>
      </Section>

      <AudioSettings rate={s.rate} voiceURI={s.voiceURI} update={update} />

      <Section title="Your data on this device">
        <Txt tone="muted">
          No account. Your passes are linked to a random id kept in this browser, not your name. Crowd data and visitor reports
          never include who you are.
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button
            kind="neutral"
            label="Clear listening progress"
            onPress={() => {
              clearSavedAudio();
              setDone('Listening progress and the offline walk copy were removed from this device.');
            }}
          />
          <Button
            kind="neutral"
            label="Reset settings"
            onPress={() => {
              resetSettings();
              setDone('Settings are back to their defaults.');
            }}
          />
          {!confirmReset && <Button kind="neutral" label="Start fresh (new id)" onPress={() => setConfirmReset(true)} />}
        </View>
        {confirmReset && (
          <View accessibilityRole="alert" style={{ gap: space[2] }}>
            <Txt>Your current passes will no longer show on this device. Start fresh?</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              <Button
                kind="primary"
                label="Yes, start fresh"
                onPress={() => {
                  resetHolderId();
                  setConfirmReset(false);
                  setDone('A new random id will be used from now on.');
                }}
              />
              <Button kind="neutral" label="Cancel" onPress={() => setConfirmReset(false)} />
            </View>
          </View>
        )}
        {done && (
          <Txt accessibilityRole="alert" tone="muted">
            {done}
          </Txt>
        )}
      </Section>

      <Section title="About the data">
        <Txt tone="muted">
          Crowd levels come from gate scans counted over a 45-minute window. In this demo almost all scans are simulated, and every
          screen says so. Visitor reports are shown separately and expire after 45 minutes. Positions on the maps are approximate.
          Opening hours are not verified yet.
        </Txt>
        <SimulatedChip freshness="Crowd data is simulated" />
      </Section>

      <Section title="Photo credits">
        {PHOTOS.map((p) => (
          <Txt key={p.pageUrl} variant="small" tone="muted">
            "{p.title}" by {p.author},{' '}
            <Txt variant="small" accessibilityRole="link" onPress={() => Linking.openURL(p.licenceUrl)} style={{ textDecorationLine: 'underline' }}>
              {p.licence}
            </Txt>{' '}
            ·{' '}
            <Txt variant="small" accessibilityRole="link" onPress={() => Linking.openURL(p.pageUrl)} style={{ textDecorationLine: 'underline' }}>
              Wikimedia Commons
            </Txt>
          </Txt>
        ))}
      </Section>
      <Txt variant="small" tone="subtle">
        {brand.appName} · {brand.builtFor}
      </Txt>
    </ScrollView>
  );
}

function AudioSettings({
  rate,
  voiceURI,
  update,
}: {
  rate: number;
  voiceURI: string | null;
  update: (p: { rate?: number; voiceURI?: string | null }) => void;
}) {
  const voices = useVoices();
  const english = voices.filter((v) => voiceScore(v) >= 0).sort((a, b) => voiceScore(b) - voiceScore(a)).slice(0, 8);
  const auto = bestVoice(voices, null);
  const canSpeak = Platform.OS === 'web' && voices.length > 0;
  const [previewed, setPreviewed] = useState(false);
  return (
    <Section title="Audio walk voice" labelId="set-voice">
      {canSpeak ? (
        <>
          <ChipRow labelId="set-voice">
            <Chip label={auto ? `Automatic (${auto.name})` : 'Automatic'} selected={voiceURI === null} onPress={() => update({ voiceURI: null })} />
            {english.map((v) => (
              <Chip key={v.voiceURI} label={`${v.name} · ${v.lang}`} selected={voiceURI === v.voiceURI} onPress={() => update({ voiceURI: v.voiceURI })} />
            ))}
          </ChipRow>
          <Txt variant="small" tone="subtle">
            Voices come from your device. The best ones are in Microsoft Edge (names with "Natural" or "Online").
          </Txt>
        </>
      ) : (
        <Txt tone="muted">This device has no read-aloud voices here, so the player shows timed text instead.</Txt>
      )}
      <Txt variant="bodyStrong" nativeID="set-speed">
        Speed
      </Txt>
      <ChipRow labelId="set-speed">
        {RATES.map((r) => (
          <Chip key={r} label={`${r}x`} selected={Math.abs(rate - r) < 0.001} onPress={() => update({ rate: r })} />
        ))}
      </ChipRow>
      {canSpeak && (
        <Button
          kind="neutral"
          label={previewed ? 'Play preview again' : 'Play preview'}
          onPress={() => setPreviewed(previewVoice(voices, voiceURI, rate))}
          style={{ alignSelf: 'flex-start' }}
        />
      )}
    </Section>
  );
}

function Section({ title, labelId, children }: { title: string; labelId?: string; children: React.ReactNode }) {
  return (
    <GlassCard style={{ gap: space[3] }}>
      <Txt variant="h3" accessibilityRole="header" nativeID={labelId}>
        {title}
      </Txt>
      {children}
    </GlassCard>
  );
}

function ChipRow({ labelId, children }: { labelId: string; children: React.ReactNode }) {
  return (
    <View accessibilityLabelledBy={labelId} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      {children}
    </View>
  );
}
