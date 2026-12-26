import { StyleSheet, View } from 'react-native';

import { FocusablePressable, ThemedText } from '@/components/ui';
import { getNumberDisplay } from '@/lib/api/format';
import type { VipNumber } from '@/lib/api/types';
import { useTheme } from '@/theme';

export interface NumberCardProps {
  item: VipNumber;
  onPress?: (item: VipNumber) => void;
}

export function NumberCard({ item, onPress }: NumberCardProps) {
  const theme = useTheme();
  const display = getNumberDisplay(item);

  const summaryParts = [
    display.title,
    display.isPremium ? 'Premium' : 'Basic',
    display.isSponsored ? 'Sponsored' : null,
    `${display.formattedGstPrice} including GST`,
    display.showDiscount
      ? `Original price ${display.formattedCompareAtPrice}${
          display.discountPercent > 0 ? `, ${display.discountPercent}% off` : ''
        }`
      : null,
    display.tags.length ? display.tags.join(', ') : null,
  ].filter(Boolean);
  const summaryLabel = summaryParts.join('. ');

  return (
    <FocusablePressable
      role="link"
      accessibilityRole="link"
      accessibilityLabel={summaryLabel}
      aria-label={summaryLabel}
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: display.isPremium ? theme.colors.accent : theme.colors.border,
          borderRadius: theme.radii.md,
          padding: theme.spacing.base,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <ThemedText variant="heading" style={styles.number}>
          {display.title}
        </ThemedText>
        <View style={styles.badges}>
          {display.isSponsored ? (
            <View style={[styles.badge, { backgroundColor: theme.colors.badgeNeutralBg }]}>
              <ThemedText variant="caption" tone="onBadgeNeutral" weight="semibold">
                SPONSORED
              </ThemedText>
            </View>
          ) : null}
          <View
            style={[
              styles.badge,
              { backgroundColor: display.isPremium ? theme.colors.accent : theme.colors.border },
            ]}
          >
            <ThemedText
              variant="caption"
              tone={display.isPremium ? 'onAccent' : 'primary'}
              weight="semibold"
            >
              {display.isPremium ? '★ PREMIUM' : 'BASIC'}
            </ThemedText>
          </View>
        </View>
      </View>

      {display.tags.length ? (
        <View style={styles.tagRow}>
          {display.tags.map((tag) => (
            <View
              key={tag}
              style={[
                styles.tag,
                { backgroundColor: theme.colors.accent + '22', borderRadius: theme.radii.full },
              ]}
            >
              <ThemedText variant="caption" tone="accent" weight="semibold">
                {tag}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.priceRow}>
        <ThemedText variant="title" tone="accent" weight="bold">
          {display.formattedGstPrice}
        </ThemedText>
        {display.showDiscount ? (
          <>
            <ThemedText
              variant="label"
              tone="secondary"
              style={styles.mrp}
              accessibilityLabel={`Original price ${display.formattedCompareAtPrice}`}
            >
              Was {display.formattedCompareAtPrice}
            </ThemedText>
            {display.discountPercent > 0 ? (
              <ThemedText variant="label" tone="success" weight="semibold">
                {display.discountPercent}% off
              </ThemedText>
            ) : null}
          </>
        ) : null}
      </View>
      <ThemedText variant="caption" tone="secondary">
        incl. GST
      </ThemedText>
    </FocusablePressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  number: { letterSpacing: 1, flexShrink: 1 },
  badges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  mrp: { textDecorationLine: 'line-through' },
});
