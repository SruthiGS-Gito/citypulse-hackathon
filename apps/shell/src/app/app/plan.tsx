import { ScrollView } from 'react-native';
import { space } from '@citypulse/shared';
import { PlanMyTime } from '@citypulse/mfe-crowd-map';

/** "Plan my visit" tile target. Not in the nav bars; reached from Home. */
export default function PlanRoute() {
  return (
    <ScrollView contentContainerStyle={{ padding: space[4] }}>
      <PlanMyTime />
    </ScrollView>
  );
}
