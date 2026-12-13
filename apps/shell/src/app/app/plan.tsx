import { Page } from '@citypulse/shared';
import { PlanMyTime } from '@citypulse/mfe-crowd-map';

/** "Plan my visit" tile target. Not in the nav bars; reached from Home. */
export default function PlanRoute() {
  return (
    <Page>
      <PlanMyTime />
    </Page>
  );
}
