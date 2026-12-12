import { Info, RefreshCw, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { radius, space } from '../tokens/layout';
import { Button } from './Button';
import { Txt } from './Txt';

/** Grey blocks shaped like the content, announced as "Loading". */
export function LoadingSkeleton({ blocks = [56, 240, 140] }: { blocks?: number[] }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ gap: space[4] }}>
      {blocks.map((h, i) => (
        <View key={i} style={{ height: h, borderRadius: radius['2xl'], backgroundColor: colors.surfaceMuted }} />
      ))}
    </View>
  );
}

export function ErrorState({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        alignItems: 'center',
        padding: space[8],
        borderRadius: radius['2xl'],
        borderWidth: 1,
        borderColor: colors.danger,
        backgroundColor: colors.dangerSurface,
        gap: space[3],
      }}
    >
      <TriangleAlert size={28} color={colors.danger} aria-hidden />
      <Txt variant="h3" style={{ textAlign: 'center' }}>
        {title}
      </Txt>
      <Txt tone="muted" style={{ textAlign: 'center', maxWidth: 440 }}>
        {message}
      </Txt>
      {onRetry && <Button label="Try again" kind="neutral" onPress={onRetry} icon={<RefreshCw size={16} color={colors.text} />} />}
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        padding: space[8],
        borderRadius: radius['2xl'],
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: colors.borderStrong,
        gap: space[3],
      }}
    >
      <Info size={28} color={colors.textMuted} aria-hidden />
      <Txt variant="h3" style={{ textAlign: 'center' }}>
        {title}
      </Txt>
      <Txt tone="muted" style={{ textAlign: 'center', maxWidth: 440 }}>
        {message}
      </Txt>
    </View>
  );
}

/** Placeholder for screens not built yet. Says which module owns it. */
export function ComingSoon({ title, module, note, demo }: { title: string; module: string; note: string; demo?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      <View>
        <Txt variant="eyebrow" color={demo ? colors.demo : colors.primary}>
          {demo ? 'Demo tools' : module}
        </Txt>
        <Txt variant="display" style={{ marginTop: space[1] }}>
          {title}
        </Txt>
      </View>
      <EmptyState title="Not built yet" message={note} />
    </View>
  );
}
