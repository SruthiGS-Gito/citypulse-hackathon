import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme';
import { fontFamily, fontSize, letterSpacing, lineHeight } from '../tokens/typography';

type Variant = 'micro' | 'display' | 'h2' | 'h3' | 'h4' | 'body' | 'bodyStrong' | 'small' | 'caption' | 'eyebrow';
type Tone = 'default' | 'muted' | 'subtle' | 'onPrimary' | 'onPrimaryAccent' | 'danger';

const variants: Record<Variant, TextStyle> = {
  micro: { fontFamily: fontFamily.body.bold, fontSize: fontSize.micro, letterSpacing: letterSpacing.wide },
  display: { fontFamily: fontFamily.heading.bold, fontSize: fontSize['3xl'], lineHeight: fontSize['3xl'] * lineHeight.tight, letterSpacing: letterSpacing.tight },
  h2: { fontFamily: fontFamily.heading.semibold, fontSize: fontSize['2xl'], lineHeight: fontSize['2xl'] * lineHeight.tight },
  h3: { fontFamily: fontFamily.heading.semibold, fontSize: fontSize.xl, lineHeight: fontSize.xl * lineHeight.normal },
  h4: { fontFamily: fontFamily.heading.semibold, fontSize: fontSize.base, lineHeight: fontSize.base * lineHeight.normal },
  body: { fontFamily: fontFamily.body.regular, fontSize: fontSize.sm, lineHeight: fontSize.sm * lineHeight.relaxed },
  bodyStrong: { fontFamily: fontFamily.body.semibold, fontSize: fontSize.sm, lineHeight: fontSize.sm * lineHeight.relaxed },
  small: { fontFamily: fontFamily.body.medium, fontSize: fontSize.xs, lineHeight: fontSize.xs * lineHeight.normal },
  caption: { fontFamily: fontFamily.body.semibold, fontSize: fontSize.caption },
  eyebrow: {
    fontFamily: fontFamily.body.bold,
    fontSize: fontSize.caption,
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
