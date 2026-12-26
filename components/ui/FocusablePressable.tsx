import { type Ref, useState } from 'react';
import {
  Platform,
  Pressable,
  type NativeSyntheticEvent,
  type PressableProps,
  type StyleProp,
  type TargetedEvent,
  type View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

export interface UseFocusRingOptions {
  disabled?: boolean | null;
  onFocus?: ((e: NativeSyntheticEvent<TargetedEvent>) => void) | null;
  onBlur?: ((e: NativeSyntheticEvent<TargetedEvent>) => void) | null;
}

export interface UseFocusRingResult {
  isFocused: boolean;
  focusRingStyle: ViewStyle | null;
  onFocus: (e: NativeSyntheticEvent<TargetedEvent>) => void;
  onBlur: (e: NativeSyntheticEvent<TargetedEvent>) => void;
}

/**
 * Tracks focus state and produces a zero-layout-shift, high-contrast focus
 * ring style using the active theme's `focusRing` token (WCAG 2.2 SC 2.4.7).
 */
export function useFocusRing(options: UseFocusRingOptions = {}): UseFocusRingResult {
  const { disabled, onFocus: callerOnFocus, onBlur: callerOnBlur } = options;
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const onFocus = (e: NativeSyntheticEvent<TargetedEvent>) => {
    setIsFocused(true);
    callerOnFocus?.(e);
  };

  const onBlur = (e: NativeSyntheticEvent<TargetedEvent>) => {
    setIsFocused(false);
    callerOnBlur?.(e);
  };

  const active = isFocused && !disabled;

  const focusRingStyle: ViewStyle | null = active
    ? Platform.OS === 'web'
      ? ({
          outlineWidth: 2,
          outlineStyle: 'solid',
          outlineColor: theme.colors.focusRing,
          outlineOffset: 2,
        } as ViewStyle)
      : {
          borderColor: theme.colors.focusRing,
          shadowColor: theme.colors.focusRing,
          shadowOpacity: 0.4,
          shadowRadius: 4,
          shadowOffset: { width: 0, height: 0 },
        }
    : null;

  return { isFocused: active, focusRingStyle, onFocus, onBlur };
}

export interface FocusablePressableProps extends PressableProps {
  ref?: Ref<View>;
  focusStyle?: StyleProp<ViewStyle>;
}

/**
 * Accessible Pressable wrapper that consistently displays the themed focus
 * ring across web, iOS, and Android without layout shift.
 */
export function FocusablePressable({
  ref,
  disabled,
  onFocus,
  onBlur,
  style,
  focusStyle,
  ...rest
}: FocusablePressableProps) {
  const { focusRingStyle, onFocus: handleFocus, onBlur: handleBlur } = useFocusRing({
    disabled,
    onFocus,
    onBlur,
  });

  return (
    <Pressable
      ref={ref}
      disabled={disabled}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        focusRingStyle,
        focusRingStyle ? focusStyle : null,
      ]}
      {...rest}
    />
  );
}
