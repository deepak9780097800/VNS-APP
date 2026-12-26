import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, Screen, TextField, ThemedText } from '@/components/ui';
import { useTheme } from '@/theme';

export default function ChatScreen() {
  const theme = useTheme();

  return (
    <Screen title="Ask VNS | VNS" scroll={false}>
      <Stack.Screen options={{ title: 'Ask VNS' }} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.messages}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.bubble}>
            <ThemedText>
              Hi! I&apos;m your VNS assistant. Ask me to find a lucky number, explain a
              numerology reading, or track an order. (AI responses come in a later step.)
            </ThemedText>
          </Card>
        </ScrollView>

        <View style={styles.composer}>
          <TextField
            label="Message"
            labelHidden
            disabled
            placeholder="Type a message…"
            containerStyle={styles.inputWrap}
            inputStyle={[
              styles.input,
              {
                borderRadius: theme.radii.full,
              },
            ]}
          />
          <Button title="Send" fullWidth={false} disabled style={styles.send} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  messages: { flex: 1 },
  messagesContent: { paddingBottom: 8 },
  bubble: { alignSelf: 'flex-start', maxWidth: '90%' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  inputWrap: {
    flex: 1,
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  send: { paddingHorizontal: 20 },
});
