import { View, type ViewProps } from 'react-native';
import { useTheme } from '../theme';
import { elevation, radius, space } from '../tokens/layout';

export function Card({ style, padded = true, ...rest }: ViewProps & { padded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
          padding: padded ? space[6] : 0,
          shadowColor: '#000',
          ...elevation.card,
        },
        style,
      ]}
      {...rest}
    />
  );
}
