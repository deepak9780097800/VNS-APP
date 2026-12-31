import { StyleSheet, Text, type TextProps } from 'react-native';

import { darkColors, lightColors, typography, useTheme } from '@/theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';
export type TextTone =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'inverse'
  | 'onAccent'
  | 'onBadgeNeutral'
  | 'danger'
  | 'success';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
type FontWeightKey = keyof typeof typography.fontWeight;

const { fontSize, fontWeight, lineHeight } = typography;

const variantStyles = StyleSheet.create({
  display: { fontSize: fontSize['2xl'], lineHeight: lineHeight['2xl'], fontWeight: fontWeight.bold },
  title: { fontSize: fontSize.xl, lineHeight: lineHeight.xl, fontWeight: fontWeight.bold },
  heading: { fontSize: fontSize.lg, lineHeight: lineHeight.lg, fontWeight: fontWeight.semibold },
  body: { fontSize: fontSize.base, lineHeight: lineHeight.base, fontWeight: fontWeight.regular },
  label: { fontSize: fontSize.sm, lineHeight: lineHeight.sm, fontWeight: fontWeight.medium },
  caption: { fontSize: fontSize.xs, lineHeight: lineHeight.xs, fontWeight: fontWeight.regular },
});

const weightStyles = StyleSheet.create({
  regular: { fontWeight: fontWeight.regular },
  medium: { fontWeight: fontWeight.medium },
  semibold: { fontWeight: fontWeight.semibold },
  bold: { fontWeight: fontWeight.bold },
});

const lightToneStyles = StyleSheet.create({
  primary: { color: lightColors.textPrimary },
  secondary: { color: lightColors.textSecondary },
  accent: { color: lightColors.accentText },
  inverse: { color: lightColors.onPrimary },
  onAccent: { color: lightColors.onAccent },
  onBadgeNeutral: { color: lightColors.onBadgeNeutral },
  danger: { color: lightColors.danger },
  success: { color: lightColors.success },
});

const darkToneStyles = StyleSheet.create({
  primary: { color: darkColors.textPrimary },
  secondary: { color: darkColors.textSecondary },
  accent: { color: darkColors.accentText },
  inverse: { color: darkColors.onPrimary },
  onAccent: { color: darkColors.onAccent },
  onBadgeNeutral: { color: darkColors.onBadgeNeutral },
  danger: { color: darkColors.danger },
  success: { color: darkColors.success },
});

export interface ThemedTextProps extends TextProps {
  variant?: Variant;
  tone?: TextTone;
  weight?: FontWeightKey;
  /** Expose semantic heading role and aria-level (WCAG 2.2 SC 1.3.1). */
  headingLevel?: HeadingLevel;
  /** Hide purely decorative icons/emojis from assistive technologies (SC 1.1.1). */
  decorative?: boolean;
  /** Language tag for inline language changes on web, e.g. "hi" (SC 3.1.2). */
  lang?: string;
}

export function ThemedText({
  variant = 'body',
  tone = 'primary',
  weight,
  headingLevel,
  decorative,
  lang,
  style,
  role,
  accessibilityRole,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();
  const toneStyles = theme.dark ? darkToneStyles : lightToneStyles;

  const headingProps = headingLevel
    ? {
        role: role ?? ('heading' as const),
        'aria-level': headingLevel,
        accessibilityRole: accessibilityRole ?? ('header' as const),
      }
    : {
        role,
        accessibilityRole,
      };

  const decorativeProps = decorative
    ? {
        'aria-hidden': true,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no' as const,
      }
    : {};

  // react-native-web forwards `lang` directly to the underlying DOM span.
  const langProps = lang ? ({ lang } as Partial<TextProps>) : {};

  return (
    <Text
      style={[
        variantStyles[variant],
        toneStyles[tone],
        weight ? weightStyles[weight] : null,
        style,
      ]}
      {...headingProps}
      {...decorativeProps}
      {...langProps}
      {...rest}
    />
  );
}
