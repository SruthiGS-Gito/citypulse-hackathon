/**
 * Illustrated placeholder for attraction images. Simple original shapes per category,
 * drawn with token colours. Decorative only: hidden from screen readers.
 */
import { View } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { useTheme } from '../theme';
import { palette as p } from '../tokens/colors';

type Kind = 'museum' | 'palace' | 'dome' | 'beach' | 'trees' | 'gallery';

const KIND_OF_CATEGORY: Record<string, Kind> = {
  museum: 'museum',
  'science museum': 'dome',
  planetarium: 'dome',
  'art gallery': 'gallery',
  'palace museum': 'palace',
  'palace grounds': 'palace',
  beach: 'beach',
  zoo: 'trees',
  'tourist village': 'trees',
};

const SKY: Record<Kind, [string, string]> = {
  museum: [p.amber[100], p.amber[900]],
  palace: [p.emerald[100], p.emerald[800]],
  dome: ['#DCE7F5', '#1E3A5F'],
  beach: ['#D9EEF2', '#155E75'],
  trees: [p.emerald[50], p.emerald[700]],
  gallery: [p.rose[50], p.rose[800]],
};

export function Illustration({ category, height = 160 }: { category: string; height?: number }) {
  const { name } = useTheme();
  const kind = KIND_OF_CATEGORY[category] ?? 'museum';
  const [sky, ink] = SKY[kind];
  const bg = name === 'dark' ? p.stone[800] : sky;
  const ground = name === 'dark' ? p.stone[700] : p.stone[200];
  const sun = p.amber[400];

  return (
    <View
      style={{ height, width: '100%' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="320" height="160" fill={bg} />
        <Circle cx="262" cy="42" r="18" fill={sun} opacity={0.85} />
        <Rect x="0" y="128" width="320" height="32" fill={ground} />
        {kind === 'museum' && (
          <>
            <Polygon points="100,70 160,40 220,70" fill={ink} />
            <Rect x="104" y="70" width="112" height="8" fill={ink} />
            {[112, 136, 160, 184, 204].map((x) => (
              <Rect key={x} x={x} y="80" width="8" height="44" fill={ink} opacity={0.85} />
            ))}
            <Rect x="98" y="122" width="124" height="6" fill={ink} />
          </>
        )}
        {kind === 'palace' && (
          <>
            <Polygon points="70,82 160,52 250,82" fill={ink} />
            <Rect x="82" y="82" width="156" height="46" fill={ink} opacity={0.9} />
            {[96, 124, 152, 180, 208].map((x) => (
              <Rect key={x} x={x} y="94" width="14" height="20" rx="7" fill={bg} />
            ))}
          </>
        )}
        {kind === 'dome' && (
          <>
            <Path d="M110,96 A50,50 0 0 1 210,96 Z" fill={ink} />
            <Rect x="104" y="96" width="112" height="32" fill={ink} opacity={0.9} />
            <Rect x="150" y="104" width="20" height="24" fill={bg} />
          </>
        )}
        {kind === 'gallery' && (
          <>
            <Rect x="96" y="56" width="128" height="72" fill={ink} />
            <Rect x="112" y="68" width="96" height="48" fill={bg} />
            <Path d="M112,116 L144,88 L168,106 L184,94 L208,116 Z" fill={ink} opacity={0.6} />
          </>
        )}
        {kind === 'beach' && (
          <>
            <Rect x="0" y="100" width="320" height="28" fill={ink} opacity={0.75} />
            <Path d="M0,108 Q20,100 40,108 T80,108 T120,108 T160,108 T200,108 T240,108 T280,108 T320,108" stroke={bg} strokeWidth="3" fill="none" />
            <Rect x="0" y="128" width="320" height="32" fill={p.amber[200]} opacity={name === 'dark' ? 0.3 : 1} />
          </>
        )}
        {kind === 'trees' && (
          <>
            {[90, 140, 196, 240].map((x, i) => (
              <Circle key={x} cx={x} cy={96 - (i % 2) * 10} r={22 + (i % 2) * 6} fill={ink} opacity={0.85 - i * 0.1} />
            ))}
            {[90, 140, 196, 240].map((x) => (
              <Rect key={`t${x}`} x={x - 3} y="104" width="6" height="24" fill={ink} />
            ))}
          </>
        )}
      </Svg>
    </View>
  );
}
