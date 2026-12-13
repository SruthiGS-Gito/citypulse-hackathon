import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme';
import { fontFamily, letterSpacing } from '../tokens/typography';

type Variant = 'micro' | 'display' | 'h2' | 'h3' | 'h4' | 'body' | 'bodyStrong' | 'small' | 'caption' | 'eyebrow';
type Tone = 'default' | 'muted' | 'subtle' | 'onPrimary' | 'onPrimaryAccent' | 'danger';

/** Scale 12/14/16/20/28/40, line height 1.5 (headings 28+ use 1.25). */
const variants: Record<Variant, TextStyle> = {
  micro: { fontFamily: fontFamily.body.bold, fontSize: 12, lineHeight: 18, letterSpacing: letterSpacing.wide },
  display: { fontFamily: fontFamily.heading.bold, fontSize: 28, lineHeight: 35, letterSpacing: letterSpacing.tight },
  h2: { fontFamily: fontFamily.heading.semibold, fontSize: 20, lineHeight: 30 },
  h3: { fontFamily: fontFamily.heading.semibold, fontSize: 16, lineHeight: 24 },
  h4: { fontFamily: fontFamily.heading.semibold, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fontFamily.body.regular, fontSize: 14, lineHeight: 21 },
  bodyStrong: { fontFamily: fontFamily.body.semibold, fontSize: 14, lineHeight: 21 },
  small: { fontFamily: fontFamily.body.medium, fontSize: 12, lineHeight: 18 },
  caption: { fontFamily: fontFamily.body.semibold, fontSize: 12, lineHeight: 18 },
  eyebrow: {
    fontFamily: fontFamily.body.bold,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: letterSpacing.wider,
    textTransform: 'uppercase',
  },
};

export interface TxtProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  color?: string;
}

/** All text in the app goes through this so fonts and colours follow the tokens. */
export function Txt({ variant = 'body', tone = 'default', color, style, ...rest }: TxtProps) {
  const { colors } = useTheme();
  const toneColor: Record<Tone, string> = {
    default: colors.text,
    muted: colors.textMuted,
    subtle: colors.textSubtle,
    onPrimary: colors.onPrimary,
    onPrimaryAccent: colors.onPrimaryAccent,
    danger: colors.danger,
  };
  const isHeading = variant === 'display' || variant === 'h2' || variant === 'h3' || variant === 'h4';
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      style={[variants[variant], { color: color ?? toneColor[tone] }, style]}
      {...rest}
    />
  );
}
