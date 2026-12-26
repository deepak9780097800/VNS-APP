import { type Ref, useId } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type TextInput,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { StatusBanner } from './StatusBanner';
import { ThemedInput } from './ThemedInput';
import { ThemedText } from './ThemedText';

export type TextFieldRef = TextInput;

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  ref?: Ref<TextFieldRef>;
  label: string;
  /** Keep label programmatic-only for compact inline inputs such as composers. */
  labelHidden?: boolean;
  helperText?: string;
  /** Pass `null` when no error is active to keep the alert live-region mounted. */
  error?: string | null;
  errorId?: string;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

/**
 * Shared accessible form input primitive with persistent labels, autocomplete
 * forwarding, disabled ARIA state, helper text association, and live-region
 * error links (WCAG 2.2 SC 1.3.1, 1.3.5, 3.3.1, 3.3.2, 4.1.2).
 */
export function TextField({
  ref,
  label,
  labelHidden = false,
  helperText,
  error,
  errorId,
  disabled = false,
  editable,
  containerStyle,
  inputStyle,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  autoComplete,
  textContentType,
  ...rest
}: TextFieldProps) {
  const uid = useId();
  const inputId = `${uid}-input`;
  const labelId = `${uid}-label`;
  const helperId = `${uid}-helper`;
  const resolvedErrorId = errorId ?? `${uid}-error`;

  const isDisabled = disabled || editable === false;
  const hasError = Boolean(error);
  const describedBy =
    [helperText ? helperId : null, hasError ? resolvedErrorId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  const resolvedLabel = accessibilityLabel ?? label;

  return (
    <View style={[styles.container, containerStyle]}>
      {!labelHidden ? (
        <ThemedText nativeID={labelId} variant="label" tone="primary" style={styles.label}>
          {label}
        </ThemedText>
      ) : null}

      <ThemedInput
        ref={ref}
        nativeID={inputId}
        invalid={hasError}
        disabled={isDisabled}
        editable={!isDisabled}
        autoComplete={autoComplete}
        textContentType={textContentType}
        accessibilityLabel={resolvedLabel}
        accessibilityHint={accessibilityHint ?? helperText}
        aria-label={labelHidden ? resolvedLabel : undefined}
        aria-labelledby={labelHidden ? undefined : labelId}
        aria-describedby={describedBy}
        aria-invalid={hasError}
        aria-disabled={isDisabled ? true : undefined}
        accessibilityState={{
          ...accessibilityState,
          disabled: isDisabled,
        }}
        style={inputStyle}
        {...rest}
      />

      {helperText ? (
        <ThemedText nativeID={helperId} variant="caption" tone="secondary" style={styles.helper}>
          {helperText}
        </ThemedText>
      ) : null}

      {error !== undefined ? (
        <StatusBanner
          nativeID={resolvedErrorId}
          mode="alert"
          compact
          message={error}
          style={error ? styles.error : undefined}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  label: {
    marginBottom: 2,
  },
  helper: {
    marginTop: 2,
  },
  error: {
    marginTop: 6,
  },
});
