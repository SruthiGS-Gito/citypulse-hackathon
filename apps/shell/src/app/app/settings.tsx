import { useRouter, type Href } from 'expo-router';
import { ChevronRight, Info, Languages, Palette, ShieldCheck } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import {
  brand,
  Button,
  Card,
  Page,
  PageHeader,
  resetHolderId,
  resetSettings,
  Segmented,
  space,
  touch,
  Txt,
  useBreakpoint,
  useSettings,
  useTheme,
  type Appearance,
} from '@citypulse/shared';
import { clearSavedAudio } from '@citypulse/mfe-audio-guide';

type SectionId = 'appearance' | 'language' | 'privacy' | 'about';
const SECTIONS: { id: SectionId; label: string; icon: typeof Palette }[] = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'language', label: 'Language', icon: Languages },
  { id: 'privacy', label: 'Privacy and security', icon: ShieldCheck },
  { id: 'about', label: 'About', icon: Info },
];

/**
 * Settings: one centred container (max 1100). On a laptop a list on the left picks the section;
 * on a phone the sections are stacked. Rows, not cards. Everything is kept on this device only.
 * (Audio voice and speed live in the audio player's gear menu.)
 */
export default function SettingsRoute() {
  const { isLaptop } = useBreakpoint();
  const [section, setSection] = useState<SectionId>('appearance');
  return (
    <Page narrow>
      <PageHeader title="Settings" subtitle="Saved on this device only" />
      <Card padded={false}>
        {isLaptop ? (
          <View style={{ flexDirection: 'row', minHeight: 480 }}>
            <SectionList value={section} onChange={setSection} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <SectionBody id={section} />
            </View>
          </View>
        ) : (
          SECTIONS.map((s) => <SectionBody key={s.id} id={s.id} showTitle />)
        )}
      </Card>
    </Page>
  );
}

function SectionList({ value, onChange }: { value: SectionId; onChange: (s: SectionId) => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Settings sections" style={{ width: 260, padding: space[2], gap: space[1], borderRightWidth: 1, borderRightColor: colors.border }}>
      {SECTIONS.map((s) => {
        const on = s.id === value;
        const Icon = s.icon;
        return (
          <Pressable
            key={s.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(s.id)}
            style={(st) => ({
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space[3],
              paddingHorizontal: space[3],
              borderRadius: 12,
              backgroundColor: on || (st as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
            })}
          >
            <Icon size={18} color={on ? colors.text : colors.textMuted} aria-hidden />
            <Txt variant={on ? 'bodyStrong' : 'body'} color={on ? colors.text : colors.textMuted}>
              {s.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One settings row: label (and hint) on the left, its control on the right. */
function Row({ label, hint, children, first }: { label: string; hint?: string; children?: ReactNode; first?: boolean }) {
  const { colors } = useTheme();
  const { isLaptop } = useBreakpoint();
  return (
    <View
      style={{
        minHeight: 64,
        width: '100%',
        flexDirection: 'row',
        flexWrap: isLaptop ? 'nowrap' : 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[3],
        paddingVertical: space[3],
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ flex: 1, minWidth: 160, gap: 2 }}>
        <Txt variant="bodyStrong">{label}</Txt>
        {hint ? (
          <Txt variant="small" tone="muted">
            {hint}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function LinkRow({ label, href }: { label: string; href: Href }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable accessibilityRole="link" onPress={() => router.navigate(href)} style={{ minHeight: touch.min + 8, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border }}>
      <Txt variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Txt>
      <ChevronRight size={18} color={colors.textMuted} aria-hidden />
    </Pressable>
  );
}

function SectionBody({ id, showTitle = false }: { id: SectionId; showTitle?: boolean }) {
  const [s, update] = useSettings();
  const [done, setDone] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const title = SECTIONS.find((x) => x.id === id)!.label;

  let body: ReactNode = null;
  if (id === 'appearance') {
    body = (
      <Row label="Theme" hint="System follows your device setting" first>
        <View style={{ width: 300, maxWidth: '100%' }}>
          <Segmented<Appearance>
            label="Theme"
            segments={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={s.appearance}
            onChange={(v) => update({ appearance: v })}
          />
        </View>
      </Row>
    );
  } else if (id === 'language') {
    body = (
      <>
        <Row label="App language" first>
          <View style={{ width: 160 }}>
            <Segmented label="App language" segments={[{ value: 'en', label: 'English' }]} value="en" onChange={() => update({ language: 'en' })} />
          </View>
        </Row>
        <Row label="മലയാളം (Malayalam)">
          <Txt variant="small" tone="muted">
            Coming soon
          </Txt>
        </Row>
      </>
    );
  } else if (id === 'privacy') {
    body = (
      <>
        <Row label="Listening progress" hint="Where you stopped in the audio walk, and its saved text" first>
          <Button
            kind="neutral"
            label="Clear"
            onPress={() => {
              clearSavedAudio();
              setDone('Listening progress was removed from this device.');
            }}
          />
        </Row>
        <Row label="Settings" hint="Theme and player choices">
          <Button
            kind="neutral"
            label="Reset"
            onPress={() => {
              resetSettings();
              setDone('Settings are back to their defaults.');
            }}
          />
        </Row>
        <Row label="Device id" hint="Your passes are linked to a random id kept in this browser">
          {confirm ? (
            <View style={{ flexDirection: 'row', gap: space[2] }}>
              <Button
                kind="primary"
                label="Start fresh"
                onPress={() => {
                  resetHolderId();
                  setConfirm(false);
                  setDone('A new random id is used from now on. Earlier passes no longer show here.');
                }}
              />
              <Button kind="neutral" label="Cancel" onPress={() => setConfirm(false)} />
            </View>
          ) : (
            <Button kind="neutral" label="New id" onPress={() => setConfirm(true)} />
          )}
        </Row>
        {done && (
          <Txt accessibilityRole="alert" variant="small" tone="muted" style={{ paddingVertical: space[2] }}>
            {done}
          </Txt>
        )}
        <LinkRow label="Read what we store" href="/privacy" />
      </>
    );
  } else {
    body = (
      <>
        <Row label="Version" first>
          <Txt tone="muted">
            {brand.appName} {brand.version}
          </Txt>
        </Row>
        <LinkRow label="Credits" href="/credits" />
        <LinkRow label="Help center" href="/help" />
        <LinkRow label="Terms" href="/terms" />
      </>
    );
  }

  return (
    <View style={{ paddingHorizontal: space[6], paddingVertical: space[4] }}>
      {showTitle && (
        <Txt variant="h3" accessibilityRole="header" style={{ marginBottom: space[1] }}>
          {title}
        </Txt>
      )}
      {body}
    </View>
  );
}
