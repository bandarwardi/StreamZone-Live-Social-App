import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet } from 'react-native';
import { ThemeColors } from '@/constants/colors';
import {
  beginPayoutReauth,
  completePayoutPasswordReauth,
  completePayoutPhoneReauth,
  type PayoutChallenge,
  type PayoutCredentials,
} from '@/services/payout-reauth';
import { Button, Card, Field, Notice, errorMessage } from './ui';

/**
 * The server only accepts payout method changes shortly after the user proves
 * their identity again. `authorize` resolves with fresh credentials, or null
 * when the user backs out.
 */
export function usePayoutReauth(palette: ThemeColors) {
  const [challenge, setChallenge] = useState<PayoutChallenge | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const settle = useRef<((credentials: PayoutCredentials | null) => void) | null>(null);

  const close = (credentials: PayoutCredentials | null) => {
    setChallenge(null);
    setValue('');
    setError('');
    settle.current?.(credentials);
    settle.current = null;
  };

  useEffect(() => () => settle.current?.(null), []);

  const authorize = async (): Promise<PayoutCredentials | null> => {
    const start = await beginPayoutReauth();
    if (start.kind === 'ready') return start.credentials;
    return new Promise((resolve) => {
      settle.current = resolve;
      setChallenge(start);
    });
  };

  const submit = async () => {
    if (!challenge || busy) return;
    setBusy(true);
    setError('');
    try {
      const credentials =
        challenge.kind === 'phone'
          ? await completePayoutPhoneReauth(challenge.verificationId, value)
          : await completePayoutPasswordReauth(value);
      close(credentials);
    } catch (failure) {
      setError(errorMessage(failure, 'Verification failed. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const phone = challenge?.kind === 'phone';
  const modal = (
    <Modal visible={!!challenge} transparent animationType="fade" onRequestClose={() => { if (!busy) close(null); }}>
      <KeyboardAvoidingView style={styles.shade} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Card title="Verify it is you" palette={palette}>
          <Field
            label={phone ? 'Code sent to your account phone' : 'Account password'}
            palette={palette}
            value={value}
            onChangeText={setValue}
            keyboardType={phone ? 'number-pad' : 'default'}
            secureTextEntry={!phone}
            autoCapitalize="none"
            autoFocus
            editable={!busy}
          />
          {error ? <Notice tone="error" title={error} palette={palette} /> : null}
          <Button label="Verify" palette={palette} busy={busy} disabled={!value.trim()} onPress={() => void submit()} />
          <Button label="Cancel" palette={palette} secondary disabled={busy} onPress={() => close(null)} />
        </Card>
      </KeyboardAvoidingView>
    </Modal>
  );

  return { authorize, modal };
}

const styles = StyleSheet.create({
  shade: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.65)' },
});
