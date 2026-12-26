import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Screen,
  StatusBanner,
  TextField,
  ThemedText,
  type TextFieldRef,
} from '@/components/ui';
import { requestOtp, verifyOtp } from '@/lib/api/auth';
import { useAuthStore } from '@/lib/store/auth';

type Step = 'phone' | 'otp';

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const phoneInputRef = useRef<TextFieldRef>(null);
  const otpInputRef = useRef<TextFieldRef>(null);
  const hasMountedRef = useRef(false);

  // Move focus between phone and OTP fields on user-initiated step transitions.
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const frame = requestAnimationFrame(() => {
      if (step === 'otp') {
        otpInputRef.current?.focus();
      } else {
        phoneInputRef.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  async function handleRequestOtp() {
    if (phone.trim().length < 10) {
      setError('Enter a valid 10-digit phone number.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await requestOtp(phone.trim());
      setStep('otp');
      setHint(
        typeof __DEV__ !== 'undefined' && __DEV__ && res.devOtp
          ? `Dev OTP: ${res.devOtp}`
          : null,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setError(null);
    setLoading(true);
    try {
      const { token, user } = await verifyOtp(phone.trim(), otp.trim());
      await login(token, user);
      router.replace('/(tabs)/account');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid OTP.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen title="Sign in | VNS">
      <ThemedText variant="title" headingLevel={2} style={styles.heading}>
        {step === 'phone' ? 'Enter your phone' : 'Enter the OTP'}
      </ThemedText>
      <ThemedText tone="secondary" style={styles.sub}>
        {step === 'phone'
          ? 'We will send a one-time password to verify your number.'
          : `Sent to +91 ${phone}`}
      </ThemedText>

      {step === 'phone' ? (
        <TextField
          ref={phoneInputRef}
          label="Mobile number"
          value={phone}
          onChangeText={setPhone}
          placeholder="10-digit mobile number"
          keyboardType="number-pad"
          autoComplete="tel-national"
          textContentType="telephoneNumber"
          maxLength={10}
          error={error}
          inputStyle={styles.input}
        />
      ) : (
        <TextField
          ref={otpInputRef}
          label="One-time password"
          value={otp}
          onChangeText={setOtp}
          placeholder="4-digit OTP"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={4}
          error={error}
          inputStyle={styles.input}
        />
      )}

      <StatusBanner
        mode="status"
        tone="accent"
        compact
        message={hint}
        style={hint ? styles.hint : undefined}
      />

      <View style={styles.actions}>
        {step === 'phone' ? (
          <Button title="Send OTP" loading={loading} onPress={handleRequestOtp} />
        ) : (
          <>
            <Button title="Verify & continue" loading={loading} onPress={handleVerifyOtp} />
            <Button
              title="Change number"
              variant="ghost"
              onPress={() => {
                setStep('phone');
                setOtp('');
                setError(null);
                setHint(null);
              }}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: 6 },
  sub: { marginBottom: 24 },
  input: {
    paddingVertical: 14,
    fontSize: 18,
    letterSpacing: 2,
  },
  hint: { marginTop: 10 },
  actions: { marginTop: 24, gap: 8 },
});
