import { Linking, View } from 'react-native';
import { space, Txt } from '@citypulse/shared';
import { TextLink, TextPage } from '../components/Public';
import { PHOTOS } from '../photos';

/** Credits: every photo, the map attribution and the software licences in one place. Each photo
 * also keeps its own small "Photo: Author, licence" line where it is shown. */
export default function Credits() {
  return (
    <TextPage
      title="Credits"
      intro="Photos, map data and software used in CityPulse, with their licences."
      sections={[
        {
          heading: `Photos (${PHOTOS.length})`,
          body: (
            <View style={{ gap: space[3] }}>
              <Txt tone="muted">All photos are from Wikimedia Commons, bundled with the app (never hotlinked).</Txt>
              {PHOTOS.map((p) => (
                <View key={p.pageUrl} style={{ gap: 2 }}>
                  <Txt variant="bodyStrong">{p.title}</Txt>
                  <Txt tone="muted">
                    {p.author}, {p.licence}, Wikimedia Commons
                  </Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space[2] }}>
                    <TextLink label="File page" onPress={() => Linking.openURL(p.pageUrl)} />
                    <TextLink label="Licence" onPress={() => Linking.openURL(p.licenceUrl)} />
                  </View>
                </View>
              ))}
            </View>
          ),
        },
        {
          heading: 'Map',
          body: (
            <View style={{ gap: space[1] }}>
              <Txt>Map tiles and map data © OpenStreetMap contributors, under the Open Database Licence (ODbL). The map is drawn with Leaflet (BSD-2-Clause).</Txt>
              <View style={{ marginLeft: -space[2] }}>
                <TextLink label="OpenStreetMap copyright" onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')} />
              </View>
            </View>
          ),
        },
        {
          heading: 'Software and fonts',
          body: 'Icons: Lucide (ISC). Font: Inter (SIL Open Font Licence). QR codes: react-qr-code (MIT). Built with Expo and React Native Web, FastAPI, PostgreSQL, MongoDB, Redis, Redpanda and Debezium.',
        },
        {
          heading: 'Text sources',
          body: 'Place names, coordinates and audio-script facts come from Wikipedia and OpenStreetMap; each source is listed in the project’s docs/SOURCES.md.',
        },
      ]}
    />
  );
}
