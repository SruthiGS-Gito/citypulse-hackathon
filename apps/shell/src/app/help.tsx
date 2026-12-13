import { TextPage } from '../components/Public';

export default function Help() {
  return (
    <TextPage
      title="Help center"
      intro="Short answers about how CityPulse works. This is a hackathon demo; the crowd data is simulated."
      sections={[
        {
          heading: 'What do Quiet, Busy and Packed mean?',
          body: 'They compare the entries in the last 45 minutes with how many people a place can hold: Quiet below 60 %, Busy from 60 %, Packed from 85 %. Every level also has its own colour and icon.',
        },
        {
          heading: 'Why does a place say "No live data"?',
          body: 'No gate scan arrived there in the last 45 minutes, so we show nothing rather than an old number.',
        },
        {
          heading: 'Is the crowd data real?',
          body: 'Not in this demo. Entries come from simulated gate scans, and every simulated value is labelled "Simulated data".',
        },
        {
          heading: 'How does the timed pass work?',
          body: 'Choose a place and an hour slot and confirm with the demo payment (no money moves). The pass shows a QR code that refreshes about every minute and can be used once, in its slot, at that place.',
        },
        {
          heading: 'What are the +1 h, +2 h and +3 h buttons?',
          body: 'A simple prediction: passes already booked for that time plus the usual number of entries at that hour, taken from simulated history. It is labelled "Predicted from simulated history".',
        },
        {
          heading: 'Why does the audio voice sound different on my device?',
          body: 'The walk is read aloud by your browser’s built-in voice, not a recording, so the voice depends on your device. Microsoft Edge usually has the most natural voices.',
        },
        {
          heading: 'Do I need an account?',
          body: 'No. There is no sign-in. Your passes are linked to a random id kept in this browser.',
        },
        {
          heading: 'Directions open Google Maps. Why?',
          body: 'We send only the place name to Google Maps, which finds the place and the route. We do not send your location.',
        },
      ]}
    />
  );
}
