import Head from 'expo-router/head';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Web document title set via expo-router/head (WCAG 2.2 SC 2.4.2). */
  title?: string;
  /** Expose a web `main` landmark on the outer container. Default true. */
  isMain?: boolean;
  /** Wrap content in a ScrollView. Default true. */
  scroll?: boolean;
  /** Apply default horizontal/vertical padding. Default true. */
  padded?: boolean;
  edges?: readonly Edge[];
  style?: ViewStyle;
}

export function Screen({
  children,
  title,
  isMain = true,
  scroll = true,
  padded = true,
  edges = ['top', 'left', 'right'],
  style,
}: ScreenProps) {
  const theme = useTheme();
  const padding: ViewStyle = padded
    ? { paddingHorizontal: theme.spacing.base, paddingVertical: theme.spacing.base }
    : {};

  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[padding, style]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padding, style]}>{children}</View>
  );

  return (
    <>
      {title ? (
        <Head>
          <title>{title}</title>
        </Head>
      ) : null}
      <SafeAreaView
        edges={edges}
        role={isMain ? 'main' : undefined}
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
      >
        {content}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
