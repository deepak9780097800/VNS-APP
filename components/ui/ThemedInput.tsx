import { type Ref } from 'react';
import {
  StyleSheet,
  TextInput,
  type NativeSyntheticEvent,
  type StyleProp,
  type TargetedEvent,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

import { useTheme } from '@/theme';
import { useFocusRing } from './FocusablePressable';

export interface ThemedInputProps extends TextInputProps {
  ref?: Ref<TextInput>;
  invalid?: boolean;
  disabled?: boolean;
  style?: StyleProp<TextStyle>;
}

/**
 * Shared themed TextInput primitive with WCAG 2.2 AA `inputBorder` contrast
 * and consistent focus ring styling across light and dark modes.
 */
export function ThemedInput({
  ref,
  invalid = false,
  disabled = false,
  editable,
  onFocus,
  onBlur,
  style,
  placeholderTextColor,
  ...rest
}: ThemedInputProps) {
  const theme = useTheme();
  const isDisabled = disabled || editable === false;
  const { focusRingStyle, onFocus: handleFocus, onBlur: handleBlur } = useFocusRing({
    disabled: isDisabled,
    onFocus: onFocus as ((e: NativeSyntheticEvent<TargetedEvent>) => void) | undefined,
    onBlur: onBlur as ((e: NativeSyntheticEvent<TargetedEvent>) => void) | undefined,
  });

  return (
    <TextInput
      ref={ref}
      editable={!isDisabled}
      placeholderTextColor={placeholderTextColor ?? theme.colors.textSecondary}
      onFocus={handleFocus as TextInputProps['onFocus']}
      onBlur={handleBlur as TextInputProps['onBlur']}
      style={[
        styles.input,
        {
          backgroundColor: theme.colors.surface,
          borderColor: invalid ? theme.colors.danger : theme.colors.inputBorder,
          borderRadius: theme.radii.md,
          color: theme.colors.textPrimary,
        },
        isDisabled ? styles.disabled : null,
        focusRingStyle,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  disabled: {
    opacity: 0.65,
  },
});
