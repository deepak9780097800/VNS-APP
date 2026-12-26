import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';
import { Button } from './Button';
import { ThemedText, type TextTone } from './ThemedText';

export interface StatusBannerProps {
  /** 'alert' -> assertive error announcements; 'status' -> polite status updates. */
  mode: 'alert' | 'status';
  message?: string | null;
  children?: ReactNode;
  loading?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  nativeID?: string;
  tone?: TextTone;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared accessible live-region primitive for errors, loading states, empty
 * states, dev hints, and dynamic calculation updates (WCAG 2.2 SC 4.1.3).
 */
export function StatusBanner({
  mode,
  message,
  children,
  loading = false,
  onRetry,
  retryLabel = 'Retry',
  nativeID,
  tone,
  compact = false,
  style,
}: StatusBannerProps) {
  const theme = useTheme();
  const isAlert = mode === 'alert';
  const resolvedTone: TextTone = tone ?? (isAlert ? 'danger' : 'secondary');
  const hasContent = Boolean(loading || message || children || onRetry);

  return (
    <View
      nativeID={nativeID}
      role={isAlert ? 'alert' : 'status'}
      aria-live={isAlert ? 'assertive' : 'polite'}
      accessibilityLiveRegion={isAlert ? 'assertive' : 'polite'}
      aria-busy={loading ? true : undefined}
      style={[
        hasContent ? (compact ? styles.compact : styles.block) : styles.empty,
        style,
      ]}
    >
      {loading ? (
        <View style={[styles.loadingRow, compact ? styles.loadingCompact : null]}>
          <ActivityIndicator
            color={theme.colors.primary}
            accessibilityLabel={message || 'Loading'}
          />
          {message ? (
            <ThemedText variant={compact ? 'label' : 'body'} tone={resolvedTone}>
              {message}
            </ThemedText>
          ) : null}
        </View>
      ) : (
        <>
          {message ? (
            <ThemedText
              variant={compact ? 'label' : 'body'}
              tone={resolvedTone}
              style={compact ? undefined : styles.centeredText}
            >
              {message}
            </ThemedText>
          ) : null}
          {children}
        </>
      )}

      {onRetry ? (
        <Button
          title={retryLabel}
          variant="outline"
          fullWidth={false}
          onPress={onRetry}
          style={styles.retryButton}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    height: 0,
    overflow: 'hidden',
  },
  compact: {
    gap: 8,
  },
  block: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingCompact: {
    justifyContent: 'flex-start',
  },
  centeredText: {
    textAlign: 'center',
  },
  retryButton: {
    minWidth: 120,
  },
});
