import { type Ref } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';
import { FocusablePressable } from './FocusablePressable';
import { ThemedText, type TextTone } from './ThemedText';

type Variant = 'primary' | 'accent' | 'outline' | 'ghost';

export interface ButtonProps extends Omit<PressableProps, 'style'> {
  ref?: Ref<View>;
  title: string;
  variant?: Variant;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  ref,
  title,
  variant = 'primary',
  loading = false,
  fullWidth = true,
  disabled,
  accessibilityLabel,
  accessibilityState,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = Boolean(disabled || loading);

  const base: ViewStyle = {
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    alignSelf: fullWidth ? 'stretch' : 'flex-start',
  };

  const byVariant: Record<Variant, ViewStyle> = {
    primary: { backgroundColor: theme.colors.primary },
    accent: { backgroundColor: theme.colors.accent },
    outline: { backgroundColor: 'transparent', borderColor: theme.colors.primary },
    ghost: { backgroundColor: 'transparent' },
  };

  const tone: TextTone =
    variant === 'accent'
      ? 'onAccent'
      : variant === 'primary'
        ? 'inverse'
        : 'primary';

  const indicatorColor =
    variant === 'accent'
      ? theme.colors.onAccent
      : variant === 'primary'
        ? theme.colors.onPrimary
        : theme.colors.textPrimary;

  const resolvedLabel = accessibilityLabel ?? title;

  return (
    <FocusablePressable
      ref={ref}
      role="button"
      accessibilityRole="button"
      accessibilityLabel={resolvedLabel}
      aria-label={resolvedLabel}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-busy={Boolean(loading)}
      accessibilityState={{
        ...accessibilityState,
        disabled: isDisabled,
        busy: Boolean(loading),
      }}
      style={({ pressed }) => [
        base,
        byVariant[variant],
        pressed && !isDisabled ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={indicatorColor} accessibilityLabel={`${resolvedLabel}, loading`} />
      ) : (
        <ThemedText variant="label" tone={tone} weight="semibold">
          {title}
        </ThemedText>
      )}
    </FocusablePressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
