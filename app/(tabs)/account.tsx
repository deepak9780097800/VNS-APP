import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Screen, StatusBanner, ThemedText } from '@/components/ui';
import { useAuthStore } from '@/lib/store/auth';

export default function AccountScreen() {
  const { user, token, logout } = useAuthStore();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function handleLogout() {
    setLogoutError(null);
    setLoggingOut(true);
    try {
      await logout();
    } catch (e) {
      setLogoutError(
        e instanceof Error ? e.message : 'Could not clear your saved session. Please try again.',
      );
    } finally {
      setLoggingOut(false);
    }
  }

  if (!token) {
    return (
      <Screen title="Account | VNS">
        <View style={styles.center}>
          <ThemedText variant="display" decorative>
            👤
          </ThemedText>
          <ThemedText variant="heading" headingLevel={2} style={styles.title}>
            Welcome to VNS
          </ThemedText>
          <ThemedText tone="secondary" style={styles.sub}>
            Sign in with your phone number to manage orders and wishlist.
          </ThemedText>
          <Link href="/(auth)/login" asChild>
            <Button title="Sign in / Sign up" style={styles.cta} />
          </Link>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Account | VNS">
      <Card style={styles.profile}>
        <ThemedText variant="heading" headingLevel={2}>
          {user?.name ?? 'VNS User'}
        </ThemedText>
        <ThemedText tone="secondary">{user?.phone}</ThemedText>
      </Card>

      <StatusBanner
        mode="alert"
        compact
        message={logoutError}
        style={logoutError ? styles.errorBanner : undefined}
      />

      <Button
        title="Log out"
        variant="outline"
        loading={loggingOut}
        onPress={handleLogout}
        style={styles.logout}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingTop: 80, gap: 8 },
  title: { marginTop: 12 },
  sub: { textAlign: 'center' },
  cta: { marginTop: 20, minWidth: 200 },
  profile: { marginBottom: 20 },
  errorBanner: { marginBottom: 12 },
  logout: { marginTop: 8 },
});
