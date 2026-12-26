import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, StatusBanner, TextField, ThemedText } from '@/components/ui';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import { analyze } from '@/lib/numerology/engine';

export default function NumerologyScreen() {
  const [value, setValue] = useState('');

  const result = useMemo(() => analyze(value), [value]);
  const hasDigits = value.replace(/\D/g, '').length > 0;

  const debouncedValue = useDebouncedValue(value, 350);
  const liveSummary = useMemo(() => {
    const digits = debouncedValue.replace(/\D/g, '');
    if (!digits.length) return null;
    const r = analyze(debouncedValue);
    return `Numerology updated: total ${r.total}, Bhagyank ${r.root} (${r.planet}), luck score ${r.luckScore} out of 100.`;
  }, [debouncedValue]);

  return (
    <Screen title="Numerology | VNS">
      <Stack.Screen options={{ title: 'Numerology checker' }} />

      <TextField
        label="Mobile number"
        helperText="Enter any mobile number to see its Vedic numerology reading."
        value={value}
        onChangeText={setValue}
        placeholder="Enter a number"
        keyboardType="number-pad"
        inputStyle={styles.input}
      />

      <StatusBanner
        mode="status"
        compact
        message={liveSummary}
        style={liveSummary ? styles.liveBanner : undefined}
      />

      {hasDigits ? (
        <Card style={styles.result}>
          <ThemedText variant="heading" headingLevel={2} style={styles.cardTitle}>
            Numerology reading
          </ThemedText>
          <Row label="Total" value={String(result.total)} />
          <Row label="Bhagyank (root)" value={String(result.root)} />
          <Row label="Ruling planet" value={result.planet} />
          <Row label="Luck score" value={`${result.luckScore}/100`} />
          <Row
            label="Missing digits"
            value={result.missingDigits.length ? result.missingDigits.join(', ') : 'None'}
          />
          <ThemedText tone="secondary" style={styles.summary}>
            {result.summary}
          </ThemedText>
        </Card>
      ) : null}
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
  input: {
    paddingVertical: 14,
    fontSize: 20,
    letterSpacing: 2,
  },
  liveBanner: { marginTop: 12 },
  result: { marginTop: 16 },
  cardTitle: { marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  summary: { marginTop: 12 },
});
