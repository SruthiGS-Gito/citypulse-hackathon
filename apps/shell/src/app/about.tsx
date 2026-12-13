import { Linking, View } from 'react-native';
import { brand, space, Txt } from '@citypulse/shared';
import { TextLink, TextPage } from '../components/Public';
import { PHOTOS } from '../photos';

export default function About() {
  return (
    <TextPage
      title="About and credits"
      intro={`${brand.appName} ${brand.version}: a crowd meter, timed pass and audio walk for ${brand.city}, built for a hackathon (${brand.builtFor}).`}
      sections={[
        {
          heading: 'Data sources',
          body: 'Place names, coordinates and audio-script facts come from Wikipedia and OpenStreetMap; each source is listed in the project’s docs/SOURCES.md. Capacities are illustrative. Crowd levels in this demo come from simulated gate scans.',
        },
        {
          heading: 'Map',
          body: (
            <View style={{ gap: space[1] }}>
              <Txt>Map tiles and map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).</Txt>
              <TextLink label="OpenStreetMap copyright" onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')} />
            </View>
          ),
        },
        {
          heading: 'Photos',
          body: (
            <View style={{ gap: space[2] }}>
              {PHOTOS.map((p) => (
                <View key={p.pageUrl} style={{ gap: 2 }}>
                  <Txt variant="bodyStrong">{p.title}</Txt>
                  <Txt tone="muted">
                    by {p.author}, {p.licence}, via Wikimedia Commons
                  </Txt>
                  <TextLink label="View the file page" onPress={() => Linking.openURL(p.pageUrl)} />
                </View>
              ))}
            </View>
          ),
        },
        {
          heading: 'Software',
          body: 'Built with Expo and React Native Web, FastAPI, PostgreSQL, MongoDB, Redis, Redpanda and Debezium. Map rendering uses Leaflet (BSD-2-Clause); icons are Lucide (ISC); the font is Inter (SIL Open Font Licence).',
        },
      ]}
    />
  );
}
