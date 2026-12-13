import { View } from 'react-native';
import { brand, space } from '@citypulse/shared';
import { TextLink, TextPage } from '../components/Public';

export default function About() {
  return (
    <TextPage
      title="About"
      intro={`${brand.appName} ${brand.version}: a crowd meter, timed pass and audio walk for ${brand.city}, built for a hackathon (${brand.builtFor}).`}
      sections={[
        {
          heading: 'Data sources',
          body: 'Place names, coordinates and audio-script facts come from Wikipedia and OpenStreetMap; each source is listed in the project’s docs/SOURCES.md. Capacities are illustrative. Crowd levels in this demo come from simulated gate scans.',
        },
        {
          heading: 'Credits',
          body: (
            <View style={{ gap: space[1], marginLeft: -space[2] }}>
              <TextLink label="Photo credits, map attribution and licences" href="/credits" />
            </View>
          ),
        },
        {
          heading: 'Software',
          body: 'Built with Expo and React Native Web, FastAPI, PostgreSQL, MongoDB, Redis, Redpanda and Debezium.',
        },
      ]}
    />
  );
}
