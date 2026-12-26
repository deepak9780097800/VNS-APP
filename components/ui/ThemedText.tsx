import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme';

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

export interface ThemedTextProps extends TextProps {
  variant?: Variant;
  tone?: TextTone;
  weight?: keyof ReturnType<typeof useTheme>['typography']['fontWeight'];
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
  const { fontSize, fontWeight, lineHeight } = theme.typography;

  const variantStyle: Record<Variant, TextStyle> = {
    display: { fontSize: fontSize['2xl'], lineHeight: lineHeight['2xl'], fontWeight: fontWeight.bold },
    title: { fontSize: fontSize.xl, lineHeight: lineHeight.xl, fontWeight: fontWeight.bold },
    heading: { fontSize: fontSize.lg, lineHeight: lineHeight.lg, fontWeight: fontWeight.semibold },
    body: { fontSize: fontSize.base, lineHeight: lineHeight.base, fontWeight: fontWeight.regular },
    label: { fontSize: fontSize.sm, lineHeight: lineHeight.sm, fontWeight: fontWeight.medium },
    caption: { fontSize: fontSize.xs, lineHeight: lineHeight.xs, fontWeight: fontWeight.regular },
  };

  const toneColor: Record<TextTone, string> = {
    primary: theme.colors.textPrimary,
    secondary: theme.colors.textSecondary,
    accent: theme.colors.accentText,
    inverse: theme.colors.onPrimary,
    onAccent: theme.colors.onAccent,
    onBadgeNeutral: theme.colors.onBadgeNeutral,
    danger: theme.colors.danger,
    success: theme.colors.success,
  };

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
        variantStyle[variant],
        { color: toneColor[tone] },
        weight ? { fontWeight: fontWeight[weight] } : null,
        style,
      ]}
      {...headingProps}
      {...decorativeProps}
      {...langProps}
      {...rest}
    />
  );
}
