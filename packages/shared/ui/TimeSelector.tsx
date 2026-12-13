import { View } from 'react-native';
import { TIME_CHOICES } from '../timeline';
import { useBreakpoint } from '../useBreakpoint';
import { space } from '../tokens/layout';
import type { CrowdAt, TimeChoice } from '../types';
import { InfoButton, Segmented } from './Controls';
import { Txt } from './Txt';

/** Plain words for the line under the control; method detail lives behind (i). */
const PLAIN: Record<Exclude<TimeChoice, 'now'>, string> = {
  '+1h': 'Expected in about an hour',
  '+2h': 'Expected in about two hours',
  '+3h': 'Expected in about three hours',
  earlier: 'Busiest so far today',
};

/**
 * Time control (DESIGN.md): one segmented bar, equal-width segments: Now, +1 h, +2 h, +3 h,
 * Earlier today. Under it, for anything but Now, one plain line; the forecast method and its
 * source (the BFF's label and "why") sit behind an (i).
 */
export function TimeSelector({
  value,
  onChange,
  timeline,
  error,
}: {
  value: TimeChoice;
  onChange: (v: TimeChoice) => void;
  timeline?: CrowdAt | null;
  error?: boolean;
}) {
  const { width } = useBreakpoint();
  const narrow = width < 520;
  return (
    <View style={{ gap: space[2], maxWidth: 600, width: '100%' }}>
      <Segmented
        label="Show crowd levels for"
        segments={TIME_CHOICES.map((c) => ({ value: c.value, label: narrow && c.value === 'earlier' ? 'Earlier' : c.label, a11y: c.a11y }))}
        value={value}
        onChange={onChange}
      />
      {value !== 'now' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }} accessibilityLiveRegion="polite">
          <Txt variant="small" tone="muted" style={{ flexShrink: 1 }}>
            {error ? "This time isn't available right now. Showing live levels." : timeline ? PLAIN[value] : 'Loading…'}
          </Txt>
          {timeline && !error && (
            <InfoButton label="How this is worked out" align="left">
              <Txt variant="h4">{timeline.label.replace(/simulated history/gi, 'demo history')}</Txt>
              <Txt variant="small" tone="muted">
                {timeline.why}
              </Txt>
            </InfoButton>
          )}
        </View>
      )}
    </View>
  );
}
