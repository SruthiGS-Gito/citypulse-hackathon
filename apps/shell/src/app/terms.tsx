import { TextPage } from '../components/Public';

export default function Terms() {
  return (
    <TextPage
      title="Terms (demo)"
      intro="Plain-language terms for this hackathon demo."
      sections={[
        { heading: 'A demo, not a service', body: 'CityPulse is a hackathon prototype. It is not an official service of any museum, palace or government body.' },
        { heading: 'Simulated data', body: 'Crowd levels in this demo come from simulated gate scans. Do not plan a real visit on them.' },
        { heading: 'No real tickets', body: 'Passes are demo passes. The demo payment moves no money and a pass does not let you into any real venue.' },
        {
          heading: 'Check before you go',
          body: 'Opening hours, prices and access can change. Check with the venue. Some locations on the map are approximate and are marked as such.',
        },
        { heading: 'Content and credits', body: 'Photos and map data belong to their authors under the licences listed on the About and credits page.' },
      ]}
    />
  );
}
