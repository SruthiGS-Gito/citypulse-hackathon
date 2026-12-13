import { Search, X } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  brand,
  CoverPhoto,
  glassBlur,
  Illustration,
  LiveChip,
  onPhoto,
  palette,
  radius,
  space,
  Txt,
  useTheme,
  type LiveStatus,
  type Photo,
} from '@citypulse/shared';

/**
 * Full-width hero: bundled photo (rotates by day) under a dark gradient, headline, a search box
 * that filters the attraction list locally, and a live chip driven by the real poll time.
 */
export function HeroBanner({
  height,
  photo,
  query,
  onQuery,
  live,
  compact = false,
}: {
  height: number;
  photo?: Photo;
  query: string;
  onQuery: (q: string) => void;
  live: LiveStatus;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  // The hero is always dark (text sits on a photo), in both themes.
  const ink = palette.navy[950];
  return (
    <View style={{ height, borderRadius: radius['2xl'], overflow: 'hidden', backgroundColor: ink, borderWidth: 1, borderColor: colors.glassBorder }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {photo ? <CoverPhoto photo={photo} height="100%" /> : <Illustration category="museum" height="100%" />}
      </View>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} aria-hidden pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="heroX" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={ink} stopOpacity="0.92" />
              <Stop offset="0.5" stopColor={ink} stopOpacity="0.6" />
              <Stop offset="1" stopColor={ink} stopOpacity="0.1" />
            </LinearGradient>
            <LinearGradient id="heroY" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.45" stopColor={ink} stopOpacity="0" />
              <Stop offset="1" stopColor={ink} stopOpacity="0.75" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroX)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroY)" />
        </Svg>
      </View>

      {!compact && (
        <View style={{ position: 'absolute', top: space[5], right: space[5] }}>
          <LiveChip live={live} />
        </View>
      )}

      <View style={{ flex: 1, justifyContent: 'flex-end', padding: compact ? space[5] : space[8], gap: space[3], maxWidth: compact ? 680 : 860 }}>
        {compact && <LiveChip live={live} />}
        <Txt variant="eyebrow" color={palette.cyan[300]}>
          {brand.city} • {brand.region}
        </Txt>
        <Txt
          variant="display"
          color={palette.white}
          accessibilityRole="header"
          style={{ fontSize: compact ? 30 : 46, lineHeight: compact ? 35 : 52 }}
        >
          Discover Thiruvananthapuram at the right time
        </Txt>
        <Txt color={palette.slate[200]} style={{ fontSize: compact ? 14 : 16 }}>
          Live crowd levels from gate scans. Quieter places nearby.
        </Txt>
        <SearchBox query={query} onQuery={onQuery} />
      </View>

      {photo && (
        <Txt variant="caption" color={palette.slate[300]} style={{ position: 'absolute', right: space[4], ...(compact ? { top: space[2.5] } : { bottom: space[2.5] }), opacity: 0.9 }}>
          Photo: {photo.author}, {photo.licence}
        </Txt>
      )}
    </View>
  );
}

function SearchBox({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2.5],
          marginTop: space[1],
          maxWidth: 460,
          minHeight: 48,
          paddingHorizontal: space[4],
          borderRadius: radius.full,
          backgroundColor: onPhoto.field,
          borderWidth: 1,
          borderColor: onPhoto.fieldBorder,
        },
        glassBlur(12),
      ]}
    >
      <Search size={18} color={palette.slate[200]} aria-hidden />
      <TextInput
        value={query}
        onChangeText={(t) => onQuery(t.slice(0, 60))}
        maxLength={60}
        placeholder="Search attractions…"
        placeholderTextColor={palette.slate[300]}
        accessibilityLabel="Search attractions"
        autoCorrect={false}
        style={{ flex: 1, color: palette.white, fontSize: 15, fontFamily: 'Inter_500Medium', paddingVertical: space[3], outlineStyle: 'none' } as never}
      />
      {query !== '' && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onQuery('')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <X size={18} color={palette.slate[200]} />
        </Pressable>
      )}
    </View>
  );
}
