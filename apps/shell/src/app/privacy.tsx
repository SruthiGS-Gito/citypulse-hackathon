import { TextPage } from '../components/Public';

export default function Privacy() {
  return (
    <TextPage
      title="Privacy"
      intro="CityPulse is built to work without knowing who you are."
      sections={[
        { heading: 'No accounts', body: 'There is no sign-up and we never ask for a name, email address or phone number.' },
        {
          heading: 'What this browser keeps',
          body: 'A random holder id (so you can see your passes again) and your settings such as theme, voice and speed. They stay on this device. Clearing site data removes them.',
        },
        {
          heading: 'What the server keeps',
          body: 'Your passes (place, time slot, status) linked to the random id, and gate scans (place, gate, time). Crowd data counts entries only; it never contains a pass id or holder id.',
        },
        {
          heading: 'Camera and location',
          body: 'CityPulse does not upload photos. If a feature asks for your camera or location, it explains why first, and you can say no.',
        },
        {
          heading: 'Other services',
          body: 'Map tiles come from OpenStreetMap, so your browser asks their servers for map images. Directions open Google Maps with the place name only.',
        },
        { heading: 'Logs', body: 'Server logs record requests with a random request id. QR tokens and secrets are never written to logs.' },
      ]}
    />
  );
}
