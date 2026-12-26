import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { FocusablePressable } from './FocusablePressable';
import { ThemedText, type TextTone } from './ThemedText';

export interface FilterChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  tone?: 'primary' | 'accent';
  size?: 'md' | 'sm';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable accessible filter/sort chip with button semantics, pressed/selected
 * state, focus ring, and a non-color checkmark indicator when selected.
 */
export function FilterChip({
  label,
  selected,
  onPress,
  tone = 'primary',
  size = 'sm',
  accessibilityLabel,
  style,
}: FilterChipProps) {
  const theme = useTheme();
  const isAccent = tone === 'accent';

  const activeBg = isAccent ? theme.colors.accent : theme.colors.primary;
  const activeTextTone: TextTone = isAccent ? 'onAccent' : 'inverse';
  const textVariant = size === 'md' ? 'label' : 'caption';
  const resolvedLabel = accessibilityLabel ?? label;

  return (
    <FocusablePressable
      role="button"
      accessibilityRole="button"
      accessibilityLabel={resolvedLabel}
      aria-label={resolvedLabel}
      aria-pressed={selected}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        size === 'md' ? styles.chipMd : styles.chipSm,
        {
          backgroundColor: selected ? activeBg : theme.colors.surface,
          borderColor: selected ? activeBg : theme.colors.inputBorder,
          borderRadius: theme.radii.full,
        },
        pressed ? styles.pressed : null,
        style,
      ]}
    >
      {selected ? (
        <ThemedText
          decorative
          variant={textVariant}
          tone={activeTextTone}
          weight="semibold"
          numberOfLines={1}
          style={styles.check}
        >
          ✓
        </ThemedText>
      ) : null}
      <ThemedText
        variant={textVariant}
        tone={selected ? activeTextTone : 'secondary'}
        weight={size === 'md' ? 'medium' : 'semibold'}
        numberOfLines={1}
      >
        {label}
      </ThemedText>
    </FocusablePressable>
  );
}

const styles = StyleSheet.create({
  chipMd: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
  },
  chipSm: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
  },
  check: {
    marginRight: 4,
  },
  pressed: {
    opacity: 0.85,
  },
});
