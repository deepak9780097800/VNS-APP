import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { NumberCard } from '@/components/NumberCard';
import { PressableCard, Screen, StatusBanner, ThemedText } from '@/components/ui';
import { getFeaturedNumbers } from '@/lib/api/numbers';
import { seedNumberDetailCache } from '@/lib/query';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['numbers', 'featured'],
    queryFn: ({ signal }) => getFeaturedNumbers(3, signal),
  });

  const featured = (data ?? []).slice(0, 3);

  return (
    <Screen title="Home | VNS">
      <View style={[styles.hero, { backgroundColor: theme.colors.primary, borderRadius: theme.radii.lg }]}>
        <ThemedText variant="display" tone="inverse" headingLevel={2}>
          VNS
        </ThemedText>
        <ThemedText variant="body" tone="inverse" style={styles.heroSub}>
          Premium & VIP mobile numbers, curated for you.
        </ThemedText>
      </View>

      <View style={styles.quickRow}>
        <Link href="/numerology" asChild>
          <PressableCard
            role="link"
            accessibilityRole="link"
            accessibilityLabel="Numerology. Check any number"
            aria-label="Numerology. Check any number"
            style={styles.quickCard}
          >
            <View style={styles.quickHeadingRow}>
              <ThemedText variant="heading" decorative>
                🔢
              </ThemedText>
              <ThemedText variant="heading" tone="accent" headingLevel={3}>
                Numerology
              </ThemedText>
            </View>
            <ThemedText variant="caption" tone="secondary">
              Check any number
            </ThemedText>
          </PressableCard>
        </Link>
        <Link href="/chat" asChild>
          <PressableCard
            role="link"
            accessibilityRole="link"
            accessibilityLabel="Ask VNS. AI assistant"
            aria-label="Ask VNS. AI assistant"
            style={styles.quickCard}
          >
            <View style={styles.quickHeadingRow}>
              <ThemedText variant="heading" decorative>
                💬
              </ThemedText>
              <ThemedText variant="heading" tone="accent" headingLevel={3}>
                Ask VNS
              </ThemedText>
            </View>
            <ThemedText variant="caption" tone="secondary">
              AI assistant
            </ThemedText>
          </PressableCard>
        </Link>
      </View>

      <ThemedText variant="title" headingLevel={2} style={styles.sectionTitle}>
        Featured numbers
      </ThemedText>

      {isLoading ? (
        <StatusBanner mode="status" compact loading message="Loading featured numbers…" />
      ) : isError ? (
        <StatusBanner
          mode="alert"
          compact
          message="Could not load featured numbers."
          onRetry={() => {
            void refetch();
          }}
        />
      ) : featured.length === 0 ? (
        <StatusBanner mode="status" compact message="No featured numbers available right now." />
      ) : (
        featured.map((item) => (
          <NumberCard
            key={String(item.productid)}
            item={item}
            onPress={(n) => {
              seedNumberDetailCache(queryClient, n, dataUpdatedAt);
              router.push(`/number/${n.productid}`);
            }}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    padding: 24,
    marginBottom: 20,
  },
  heroSub: { marginTop: 6, opacity: 0.9 },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  quickCard: { flex: 1 },
  quickHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: { marginBottom: 12 },
});
