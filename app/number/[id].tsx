import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Screen, StatusBanner, ThemedText } from '@/components/ui';
import { getNumberDisplay } from '@/lib/api/format';
import { getNumber } from '@/lib/api/numbers';
import { analyze } from '@/lib/numerology/engine';
import { detailQueryKey, findCachedNumber } from '@/lib/query';
import { useTheme } from '@/theme';

export default function NumberDetailScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const normalizedId = id ? String(id) : '';

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: detailQueryKey(normalizedId),
    queryFn: ({ signal }) => getNumber(normalizedId, signal),
    enabled: normalizedId.length > 0,
    initialData: () =>
      normalizedId ? findCachedNumber(queryClient, normalizedId)?.data : undefined,
    initialDataUpdatedAt: () =>
      normalizedId ? findCachedNumber(queryClient, normalizedId)?.updatedAt : undefined,
  });

  const display = data ? getNumberDisplay(data) : null;
  const numerology = data ? analyze(data.number) : null;
  const pageTitle = display ? `${display.title} | VNS` : 'Number details | VNS';

  return (
    <Screen title={pageTitle}>
      <Stack.Screen options={{ title: 'Number details' }} />

      {isLoading ? (
        <StatusBanner mode="status" loading message="Loading number details…" />
      ) : isError || !data || !display ? (
        <StatusBanner
          mode="alert"
          message="Could not load this number."
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <>
          <Card style={styles.section}>
            <ThemedText variant="display" tone="primary" headingLevel={2} style={styles.number}>
              {display.title}
            </ThemedText>
            <ThemedText tone="secondary">{display.isPremium ? '★ Premium' : 'Basic'}</ThemedText>

            <View style={styles.priceRow}>
              <ThemedText variant="title" tone="accent" weight="bold">
                {display.formattedGstPrice}
              </ThemedText>
              {display.showDiscount ? (
                <>
                  <ThemedText
                    tone="secondary"
                    style={styles.mrp}
                    accessibilityLabel={`Original price ${display.formattedCompareAtPrice}`}
                  >
                    Was {display.formattedCompareAtPrice}
                  </ThemedText>
                  {display.discountPercent > 0 ? (
                    <ThemedText tone="success" variant="label" weight="semibold">
                      {display.discountPercent}% off
                    </ThemedText>
                  ) : null}
                </>
              ) : null}
            </View>
            <ThemedText variant="caption" tone="secondary">
              incl. GST · base {display.formattedUnitPrice} + GST {display.formattedGstAmount}
            </ThemedText>

            {display.tags.length ? (
              <View style={styles.tags}>
                {display.tags.map((t) => (
                  <View
                    key={t}
                    style={[
                      styles.tag,
                      { backgroundColor: theme.colors.accent + '22', borderRadius: theme.radii.full },
                    ]}
                  >
                    <ThemedText variant="caption" tone="accent" weight="semibold">
                      {t}
                    </ThemedText>
                  </View>
                ))}
              </View>
            ) : null}
          </Card>

          {numerology ? (
            <Card style={styles.section}>
              <ThemedText variant="heading" headingLevel={2} style={styles.numTitle}>
                Numerology
              </ThemedText>
              <Row label="Total (backend)" value={String(data.total)} />
              <Row label="Total (computed)" value={String(numerology.total)} />
              <Row label="Sum (backend)" value={String(data.sum)} />
              <Row label="Bhagyank (root)" value={String(numerology.root)} />
              <Row label="Ruling planet" value={numerology.planet} />
              <Row label="Luck score" value={`${numerology.luckScore}/100`} />
              <Row
                label="Missing digits"
                value={numerology.missingDigits.length ? numerology.missingDigits.join(', ') : 'None'}
              />
              <ThemedText tone="secondary" style={styles.summary}>
                {numerology.summary}
              </ThemedText>
            </Card>
          ) : null}

          <View style={styles.buySection}>
            <Button
              title="Buy this number"
              variant="accent"
              disabled
              accessibilityHint="In-app checkout is not available yet"
            />
            <ThemedText variant="caption" tone="secondary" style={styles.buyNote}>
              In-app checkout is coming soon. Order online at vipnumbershop.com.
            </ThemedText>
          </View>
        </>
      )}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <ThemedText tone="secondary" variant="label">
        {label}
      </ThemedText>
      <ThemedText variant="label" weight="semibold">
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 16 },
  number: { letterSpacing: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  mrp: { textDecorationLine: 'line-through' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  tag: { paddingHorizontal: 10, paddingVertical: 4 },
  numTitle: { marginBottom: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  summary: { marginTop: 12 },
  buySection: { gap: 8 },
  buyNote: { textAlign: 'center' },
});
