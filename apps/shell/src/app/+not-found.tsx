import { ScrollView } from 'react-native';
import { EmptyState, space } from '@citypulse/shared';

export default function NotFound() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <EmptyState title="Page not found" message="Use the navigation to get back to CityPulse." />
    </ScrollView>
  );
}
